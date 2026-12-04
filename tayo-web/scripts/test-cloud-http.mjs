import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import next from "next";
import Stripe from "stripe";
import { SMTPServer } from "smtp-server";
import { simpleParser } from "mailparser";

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const dbHost = process.env.FIRESTORE_EMULATOR_HOST;
for (const host of [authHost,dbHost]) {
  if (!host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host)) throw Error("Local Firestore and Auth emulators are required.");
}
const projectId = "demo-tayo-account-test";
const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const secret = "whsec_" + randomUUID();
const password = randomUUID();
const admin = initializeApp({projectId}, "http-tests");
let nextApp;
let server;
let origin;
let hostToken;
let otherToken;

async function authRequest(action, body) {
  const res = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:${action}?key=demo`, {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
  });
  assert.equal(res.status,200);
  return res.json();
}

async function identity(pilot) {
  const email = `tester-${randomUUID()}@example.invalid`;
  const record = await authRequest("signUp",{email,password,returnSecureToken:true});
  const auth = getAuth(admin);
  await auth.updateUser(record.localId, {emailVerified:true});
  if (pilot) await auth.setCustomUserClaims(record.localId,{shieldHost:true});
  const {idToken} = await authRequest("signInWithPassword",{email,password,returnSecureToken:true});
  return idToken;
}

async function googleIdentity() {
  const idToken = JSON.stringify({sub:randomUUID(), email:"operator@example.invalid", email_verified:true});
  const postBody = new URLSearchParams({id_token:idToken, providerId:"google.com"}).toString();
  const account = await authRequest("signInWithIdp", {postBody, requestUri:"http://localhost", returnSecureToken:true});
  return account.idToken;
}

async function api(path,method="GET",headers={},body) {
  const res = await fetch(origin+path,{method,headers:{"Content-Type":"application/json",...headers},body:typeof body==="string"?body:JSON.stringify(body)});
  const data = await res.json();
  return {status:res.status,data};
}
const auth = token => ({Authorization:"Bearer "+token});

before(async () => {
  process.env.FIREBASE_PROJECT_ID = projectId;
  process.env.FIREBASE_CLIENT_EMAIL = `tester@${projectId}.iam.gserviceaccount.com`;
  process.env.FIREBASE_PRIVATE_KEY = generateKeyPairSync("rsa",{modulusLength:2048}).privateKey.export({type:"pkcs8",format:"pem"});
  process.env.STRIPE_SECRET_KEY = "sk_test_local_fixtures_only";
  process.env.STRIPE_WEBHOOK_SECRET = secret;
  delete process.env.STRIPE_PLUS_PRICE_ID;
  assert.ok(existsSync(join(web,".next","BUILD_ID")), "Build the Next.js app before running HTTP tests.");
  nextApp = next({dir:web,dev:false,hostname:"127.0.0.1"});
  await nextApp.prepare();
  server = createServer(nextApp.getRequestHandler());
  await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
  origin = "http://127.0.0.1:"+server.address().port;
  [hostToken,otherToken] = await Promise.all([identity(true),identity(false)]);
}, {timeout:180000});

after(async () => {
  if(server) {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
  await nextApp?.close();
  await deleteApp(admin);
});

test("billing denies anonymous checkout/portal and a signed-in checkout without a configured price", async () => {
  for(const path of ["/api/billing/checkout","/api/billing/portal"]) assert.equal((await api(path,"POST")).status,401);
  // No price is set here. The public price route says so with a 200, so the plans page has no error to log.
  const price = await api("/api/billing/price");
  assert.equal(price.status,200);
  assert.equal(price.data.configured,false);
  assert.equal(price.data.unitAmount,undefined);
  assert.equal((await api("/api/billing/checkout","POST",auth(otherToken))).status,503);
  assert.equal((await api("/api/billing/portal","POST",auth(otherToken))).status,409);
});

test("Stripe webhook checks signatures over the unmodified event body and timestamp", async () => {
  const stripe = new Stripe("sk_test_local_fixtures_only");
  const body = JSON.stringify({id:"evt_test",object:"event",type:"test.event",data:{object:{}}});
  const sign = timestamp => stripe.webhooks.generateTestHeaderString({payload:body,secret,timestamp});
  const path="/api/billing/webhook";
  assert.equal((await api(path,"POST",{},body)).status,400);
  assert.equal((await api(path,"POST",{"stripe-signature":sign()},body)).status,200);
  assert.equal((await api(path,"POST",{"stripe-signature":sign()},body+" ")).status,400);
  assert.equal((await api(path,"POST",{"stripe-signature":sign(Math.floor(Date.now()/1000)-600)},body)).status,400);
});

test("Claude admits current Plus and assigned developers, and denies free and expired students", async (t) => {
  let providerCalls = 0;
  const provider = createServer((request, response) => {
    providerCalls++;
    request.resume();
    response.writeHead(401, {"Content-Type": "application/json"});
    response.end(JSON.stringify({type: "error", error: {type: "authentication_error", message: "Local fixture"}}));
  });
  await new Promise(resolve => provider.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    provider.closeAllConnections();
    return new Promise(resolve => provider.close(resolve));
  });
  const authAdmin = getAuth(admin);
  const student = await authAdmin.verifyIdToken(otherToken);
  const operatorToken = await googleIdentity();
  const operator = await authAdmin.verifyIdToken(operatorToken);
  const host = await authAdmin.verifyIdToken(hostToken);
  t.mock.method(console, "error", () => {});
  const settings = {
    ANTHROPIC_API_KEY: "local-fixture-only",
    ANTHROPIC_BASE_URL: "http://127.0.0.1:" + provider.address().port,
    TAYO_CLAUDE_REQUIRE_PLUS: "true",
    TAYO_DEVELOPER_UIDS: operator.uid + "," + host.uid,
    TAYO_AI_DAILY_LIMIT: "30",
  };
  for (const [name, value] of Object.entries(settings)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }
  const send = token => api("/api/studio/ai/draft", "POST", auth(token), {
    kind: "cover", resume: "Built booking tools.", job: {role: "Engineer", company: "Test company"},
  });
  assert.equal((await send(otherToken)).status, 403);
  assert.equal((await send(hostToken)).status, 403);
  const entitlement = getFirestore(admin).collection("entitlements").doc(student.uid);
  await entitlement.set({plan: "plus", subscriptionStatus: "active", accessUntil: Date.now() - 60_000});
  assert.equal((await send(otherToken)).status, 403);
  assert.equal(providerCalls, 0);

  await entitlement.update({accessUntil: Date.now() + 60_000});
  for (const token of [otherToken, operatorToken]) {
    const response = await send(token);
    assert.equal(response.data.code, "claude_unavailable");
  }
  assert.equal(providerCalls, 2);
});

test("Shield enforces pilot identity, candidate consent, preflight, host actions and deletion", async () => {
  const payload = {role:"Software engineer",mode:"desktop",meeting:"https://meet.google.com/test-example-abc"};
  assert.equal((await api("/api/shield","POST",{},payload)).status,401);
  assert.equal((await api("/api/shield","POST",auth(otherToken),payload)).status,403);
  const create=await api("/api/shield","POST",auth(hostToken),payload);
  assert.equal(create.status,201);
  const {id,token}=create.data;
  const path="/api/shield/"+id;
  const host=auth(hostToken);
  const candidate={"x-tayo-invite":token};
  const change=(who,body)=>api(path,"PATCH",who,body);
  assert.equal((await api(path,"GET",auth(otherToken))).status,404);
  assert.equal((await api(path,"GET",{"x-tayo-invite":"0".repeat(64)})).status,404);
  const invite=await api(path,"GET",candidate);
  assert.equal(invite.data.actor,"candidate");
  assert.equal(invite.data.meeting,"");
  assert.equal((await change(host,{type:"start"})).status,409);
  assert.equal((await change(candidate,{type:"consent"})).status,200);
  assert.equal((await change(candidate,{type:"check",report:{schema:"tayo.checker.v1",platform:"Windows",at:new Date().toISOString(),matches:[]}})).data.room.stage,"ready");
  assert.equal((await change(candidate,{type:"start"})).status,409);
  assert.equal((await change(host,{type:"start"})).data.room.stage,"live");
  assert.equal((await api(path,"GET",candidate)).data.meeting,payload.meeting);
  assert.equal((await change(host,{type:"probe",index:0})).status,200);
  assert.equal((await change(candidate,{type:"end"})).status,409);
  assert.equal((await change(host,{type:"end"})).data.room.stage,"closed");
  // The invite key cannot wipe the record: deleting is the host's alone, and the room is still there afterwards.
  assert.equal((await api(path,"DELETE",candidate)).status,403);
  assert.equal((await api(path,"GET",candidate)).status,200);
  assert.equal((await api(path,"DELETE",host)).status,200);
  assert.equal((await api(path,"GET",candidate)).status,404);
  assert.equal((await getFirestore(admin).doc("shieldRooms/"+id).get()).exists,false);
});

test("approved outreach is owner-scoped, idempotent, cancelable, and sent once via the local SMTP server", async () => {
  const inbox = [];
  const smtp = new SMTPServer({
    disabledCommands: ["STARTTLS"],
    allowInsecureAuth: true,
    onAuth: (credentials, session, done) => done(null, { user: credentials.username }),
    onData(stream, session, done) {
      simpleParser(stream).then(mail => { inbox.push(mail); done(); }, done);
    },
  });
  await new Promise(resolve => smtp.listen(0, "127.0.0.1", resolve));
  try {
    const authApi = getAuth(admin);
    const claim = await authApi.verifyIdToken(hostToken);
    await authApi.updateUser(claim.uid, { emailVerified: true });
    const { idToken } = await authRequest("signInWithPassword", {
      email: claim.email, password,
      returnSecureToken: true,
    });
    const other = await authApi.verifyIdToken(otherToken);
    await authApi.updateUser(other.uid, { emailVerified: true });
    const { idToken: otherVerifiedToken } = await authRequest("signInWithPassword", {
      email: other.email, password,
      returnSecureToken: true,
    });
    const sender = "tayo@mail.example.invalid";
    const worker = "outreach-local-test-" + randomUUID();
    Object.assign(process.env, {
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: String(smtp.server.address().port),
      SMTP_SECURE: "false",
      SMTP_USER: sender,
      SMTP_PASS: "local-smtp-test-only",
      MAIL_FROM: sender,
      CRON_SECRET: worker,
      TAYO_OUTREACH_ALLOWED_UIDS: claim.uid,
    });
    const db = getFirestore(admin);
    const lease = db.doc("outreachWorkers/smtp");
    await lease.delete();
    const path = "/api/studio/outreach/scheduled";
    const cron = token => api("/api/cron/scheduled-outreach", "POST", auth(token));
    const draft = {
      id: randomUUID(), to: "recruiter@example.invalid", subject: "Reviewed outreach",
      body: "Hello, this is the text I approved.", sendAt: new Date(Date.now() + 600_000).toISOString(),
    };
    assert.equal((await api(path, "GET")).status, 401);
    assert.equal((await api(path, "POST", auth(otherVerifiedToken), draft)).status, 403);
    assert.equal((await cron("incorrect")).status, 401);

    const accepted = await Promise.all(Array.from({ length: 2 }, () => api(path, "POST", auth(idToken), draft)));
    assert.deepEqual(accepted.map(result => result.status), [201, 201]);
    assert.deepEqual(accepted[0].data, accepted[1].data);
    assert.equal((await api(path, "POST", auth(idToken), { ...draft, subject: "Different text" })).status, 409);
    assert.deepEqual((await api(path, "GET", auth(otherVerifiedToken))).data, { enabled: false, messages: [] });
    assert.equal((await api(path + "/" + draft.id, "DELETE", auth(otherVerifiedToken))).status, 404);
    assert.equal((await cron(worker)).data.status, "idle");
    assert.equal(inbox.length, 0);

    const canceled = { ...draft, id: randomUUID() };
    assert.equal((await api(path, "POST", auth(idToken), canceled)).status, 201);
    assert.equal((await api(path + "/" + canceled.id, "DELETE", auth(idToken))).data.message.status, "canceled");

    const expired = { ...draft, id: randomUUID() };
    assert.equal((await api(path, "POST", auth(idToken), expired)).status, 201);
    const expiredDoc = db.doc(`outreachAccounts/${claim.uid}/scheduledOutreach/${expired.id}`);
    const longAgo = Date.now() - 25 * 60 * 60 * 1000;
    await expiredDoc.update({ runAt: longAgo, sendAt: longAgo });

    const doc = db.doc(`outreachAccounts/${claim.uid}/scheduledOutreach/${draft.id}`);
    await doc.update({ runAt: Date.now() - 1000, sendAt: Date.now() - 1000 });
    const runs = await Promise.all([cron(worker), cron(worker)]);
    assert.deepEqual(runs.map(result => result.data.status).sort(), ["idle", "sent"]);
    assert.equal(inbox.length, 1);
    assert.equal(inbox[0].from.value[0].address, sender);
    assert.equal(inbox[0].to.value[0].address, draft.to);
    assert.equal(inbox[0].replyTo.value[0].address, claim.email);
    assert.equal(inbox[0].subject, draft.subject);
    assert.equal(inbox[0].text.trim(), draft.body);
    assert.equal((await expiredDoc.get()).data().status, "skipped");
    assert.equal((await expiredDoc.get()).data().body, undefined);
    assert.equal((await doc.get()).data().body, undefined);
    assert.equal((await api(path + "/" + draft.id, "DELETE", auth(idToken))).status, 409);

    const interrupted = { ...draft, id: randomUUID() };
    assert.equal((await api(path, "POST", auth(idToken), interrupted)).status, 201);
    await db.doc(`outreachAccounts/${claim.uid}/scheduledOutreach/${interrupted.id}`)
      .update({ runAt: Date.now() - 1000, status: "sending" });
    await lease.update({ until: Date.now() - 1000 });
    await expiredDoc.update({ expiresAt: Timestamp.fromMillis(Date.now() - 1000) });
    assert.equal((await cron(worker)).data.status, "unknown");
    assert.equal(inbox.length, 1);
    assert.equal((await expiredDoc.get()).exists, false);
  } finally {
    await new Promise(resolve => smtp.close(resolve));
  }
});
