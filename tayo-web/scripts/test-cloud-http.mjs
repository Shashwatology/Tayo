import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { generateKeyPairSync, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import next from "next";
import Stripe from "stripe";

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const dbHost = process.env.FIRESTORE_EMULATOR_HOST;
for (const host of [authHost,dbHost]) {
  if (!host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host)) throw Error("Local Firestore and Auth emulators are required.");
}
const projectId = "demo-tayo-account-test";
const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const secret = "whsec_" + randomUUID();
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
  const password = randomUUID();
  const record = await authRequest("signUp",{email,password,returnSecureToken:true});
  if (pilot) await getAuth(admin).setCustomUserClaims(record.localId,{shieldHost:true});
  const {idToken} = await authRequest("signInWithPassword",{email,password,returnSecureToken:true});
  return idToken;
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
