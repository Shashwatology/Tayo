import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { generateKeyPairSync } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import next from "next";

// Runs the production bundle with sign-in configured. A local stand-in answers the two Firebase Auth
// calls the Admin SDK makes in emulator mode, so no Firebase CLI, Java or network is needed.
const projectId = "demo-tayo-account-test";
const web = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const validSince = new Map();
let identity;
let nextApp;
let server;
let origin;

const part = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const unsigned = claims => `${part({alg:"none",typ:"JWT"})}.${part(claims)}.`;
const seconds = () => Math.floor(Date.now()/1000);

function idToken(uid, {age=0, provider="google.com", verified=provider === "google.com"} = {}) {
  if (!validSince.has(uid)) validSince.set(uid, seconds()-3600);
  return unsigned({
    iss:"https://securetoken.google.com/"+projectId, aud:projectId, sub:uid, user_id:uid, auth_time:seconds()-age,
    iat:seconds()-age, exp:seconds()+3600, email_verified:verified, firebase:{identities:{}, sign_in_provider:provider},
  });
}

function authStandIn(request, response) {
  let text = "";
  request.on("data", chunk => { text += chunk; });
  request.on("end", () => {
    const body = JSON.parse(text || "{}");
    let reply = {};
    if (request.url.endsWith("/accounts:lookup")) {
      const users = (body.localId || []).filter(uid => validSince.has(uid)).map(uid => ({localId:uid, validSince:String(validSince.get(uid))}));
      if (users.length) reply = {users};
    } else if (request.url.endsWith(":createSessionCookie")) {
      const claims = JSON.parse(Buffer.from(body.idToken.split(".")[1], "base64url"));
      reply = {sessionCookie:unsigned({...claims, iss:"https://session.firebase.google.com/"+projectId, iat:seconds(), exp:seconds()+body.validDuration})};
    }
    response.writeHead(200, {"Content-Type":"application/json"}).end(JSON.stringify(reply));
  });
}

const listen = handler => new Promise(done => {
  const listener = createServer(handler);
  listener.listen(0, "127.0.0.1", () => done(listener));
});
const close = listener => new Promise(done => { listener.closeAllConnections(); listener.close(done); });

async function visit(path, cookie, headers = {}) {
  const response = await fetch(origin+path, {redirect:"manual", headers:{...headers, ...(cookie ? {cookie} : {})}});
  const location = response.headers.get("location");
  const target = location ? new URL(location, origin) : null;
  return {status:response.status, to:target && target.origin === origin ? target.pathname+target.search : location, response};
}
const session = (method, token) => fetch(origin+"/api/auth/session", {method, headers:token ? {Authorization:"Bearer "+token} : {}});
async function signIn(uid, login) {
  const response = await session("POST", idToken(uid, login));
  assert.equal(response.status, 200);
  return response.headers.getSetCookie().find(value => value.startsWith("__session="));
}

before(async () => {
  assert.ok(existsSync(join(web,".next","BUILD_ID")), "Build the Next.js app before running the gate test.");
  identity = await listen(authStandIn);
  Object.assign(process.env, {
    NEXT_PUBLIC_FIREBASE_API_KEY:"demo-key", NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:projectId+".firebaseapp.com",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID:projectId, NEXT_PUBLIC_FIREBASE_APP_ID:"demo-app",
    FIREBASE_PROJECT_ID:projectId, FIREBASE_CLIENT_EMAIL:`tester@${projectId}.iam.gserviceaccount.com`,
    FIREBASE_PRIVATE_KEY:generateKeyPairSync("rsa",{modulusLength:2048}).privateKey.export({type:"pkcs8",format:"pem"}),
    FIREBASE_AUTH_EMULATOR_HOST:"127.0.0.1:"+identity.address().port,
  });
  nextApp = next({dir:web,dev:false,hostname:"127.0.0.1"});
  await nextApp.prepare();
  server = await listen(nextApp.getRequestHandler());
  origin = "http://127.0.0.1:"+server.address().port;
}, {timeout:180000});

after(async () => {
  if (server) await close(server);
  await nextApp?.close();
  if (identity) await close(identity);
});

test("a signed-out visitor is sent to sign-in and the page they asked for is kept", async () => {
  const studio = await visit("/studio");
  assert.equal(studio.status, 307);
  assert.equal(studio.to, "/login?next=/studio");
  assert.equal((await visit("/studio?tab=agents")).to, "/login?next=/studio%3Ftab%3Dagents");
  assert.equal((await visit("/studio/anything")).to, "/login?next=/studio/anything");
  assert.equal((await visit("/studio", null, {RSC:"1"})).to, "/login?next=/studio");
  const login = await visit("/login?next=/studio%3Ftab%3Dagents");
  assert.equal(login.status, 200);
  const html = await login.response.text();
  assert.match(html, /Sign in to Tayo/);
  assert.match(html, /Continue with Google/);
  assert.match(html, /Continue with GitHub/);
  assert.match(html, /Sign in with email/);
});

test("a cookie that is not a valid session is refused by the page itself", async () => {
  for (const value of ["garbage", idToken("an-id-token-is-not-a-session")]) {
    assert.deepEqual(await visit("/studio?tab=agents", "__session="+value).then(({status,to}) => [status,to]), [307, "/login?next=/studio%3Ftab%3Dagents"]);
    assert.equal((await visit("/login", "__session="+value)).status, 200);
  }
});

test("sessions require a supported recent sign-in and verified email for GitHub and password", async () => {
  for (const [token, status] of [
    [undefined, 401], ["garbage", 401], [idToken("password-user", {provider:"password"}), 403],
    [idToken("github-user", {provider:"github.com"}), 403],
    [idToken("anonymous-user", {provider:"anonymous"}), 403], [idToken("returning-user", {age:600}), 401],
    [idToken("old-password-user", {provider:"password", verified:true, age:600}), 401],
  ]) {
    const response = await session("POST", token);
    assert.equal(response.status, status);
    assert.equal(typeof (await response.json()).error, "string");
    assert.deepEqual(response.headers.getSetCookie(), []);
  }
  for (const provider of ["github.com", "password"]) {
    const cookie = (await signIn(provider + "-verified", {provider, verified:true})).split(";")[0];
    assert.equal((await visit("/studio", cookie)).status, 200);
  }
});

test("a session opens the studio for that account, sign-out clears the cookie and revocation ends it", async () => {
  const setCookie = await signIn("google-user");
  const attributes = setCookie.toLowerCase().split("; ").slice(1).filter(item => !item.startsWith("expires=")).sort();
  assert.deepEqual(attributes, ["httponly", "max-age=432000", "path=/", "samesite=lax", "secure"]);
  const cookie = setCookie.split(";")[0];

  for (const path of ["/studio", "/studio?tab=agents"]) {
    const studio = await visit(path, cookie);
    assert.equal(studio.status, 200);
    assert.match(studio.response.headers.get("cache-control"), /no-store/);
    const html = await studio.response.text();
    assert.match(html, /Opening candidate studio/);
    assert.ok(html.includes("google-user"), "The page tells the studio which account the session belongs to.");
  }
  assert.deepEqual(await visit("/login?next=/studio%3Ftab%3Dagents", cookie).then(({status,to}) => [status,to]), [307, "/studio?tab=agents"]);
  assert.equal((await visit("/login", cookie)).to, "/studio");
  assert.equal((await visit("/login?next=/plans", cookie)).to, "/plans");
  assert.equal((await visit("/login?next=https://evil.example/studio", cookie)).to, "/studio");
  assert.equal((await visit("/login?next=//evil.example/studio", cookie)).to, "/studio");

  const signOut = await session("DELETE");
  assert.equal(signOut.status, 200);
  assert.match(signOut.headers.getSetCookie().join(), /^__session=;.*Max-Age=0/i);

  validSince.set("google-user", seconds()+60);
  assert.equal((await visit("/studio", cookie)).to, "/login?next=/studio");
  assert.equal((await visit("/login", cookie)).status, 200);
});

test("the gate is for studio pages: the Claude routes answer for themselves and never redirect to sign-in", async () => {
  for (const route of ["draft", "tailor", "prep"]) {
    const response = await fetch(origin+"/api/studio/ai/"+route, {method:"POST", redirect:"manual", headers:{"Content-Type":"application/json"}, body:"{}"});
    // 501 where no Claude key is set, 401 for this signed-out request where one is.
    assert.ok([401, 501].includes(response.status), route+" "+response.status);
    assert.equal(response.headers.get("location"), null);
    assert.equal(typeof (await response.json()).error, "string");
  }
});

test("Studio job reads, search and sheets require a signed-in account", async () => {
  assert.equal((await visit("/api/studio/jobs?board=stripe")).status, 401);
  for (const route of ["jobs", "search", "sheet"]) {
    const response = await fetch(origin + "/api/studio/" + route, { method: "POST", body: "{}" });
    assert.equal(response.status, 401);
  }
  const response = await fetch(origin + "/api/studio/jobs?board=not-a-board", {
    headers: { Authorization: "Bearer " + idToken("jobs-user") },
  });
  assert.equal(response.status, 400);
  const unverified = await visit("/api/studio/jobs?board=stripe", null, {
    Authorization: "Bearer " + idToken("unverified-user", { provider: "password" }),
  });
  assert.equal(unverified.status, 403);
});

test("operator diagnostics require a verified assigned account", async () => {
  assert.equal((await visit("/operations")).to, "/login?next=/operations");
  const ordinary = (await signIn("student-user")).split(";")[0];
  const rejected = await visit("/operations", ordinary);
  assert.doesNotMatch(await rejected.response.text(), /<h1>Operator diagnostics/);
  process.env.TAYO_OWNER_UID = "operator-user";
  try {
    const allowed = (await signIn("operator-user")).split(";")[0];
    const page = await visit("/operations", allowed);
    assert.equal(page.status, 200);
    assert.match(await page.response.text(), /<h1>Operator diagnostics/);
    const alternativeSignIn = (await signIn("operator-user", {provider:"password", verified:true})).split(";")[0];
    assert.doesNotMatch(await (await visit("/operations", alternativeSignIn)).response.text(), /<h1>Operator diagnostics/);
  } finally {
    delete process.env.TAYO_OWNER_UID;
  }
});

test("without the server credentials sign-in is not required and the studio stays open", async () => {
  const saved = ["FIREBASE_CLIENT_EMAIL", "GOOGLE_APPLICATION_CREDENTIALS", "K_SERVICE"].map(name => [name, process.env[name]]);
  for (const [name] of saved) delete process.env[name];
  try {
    const studio = await visit("/studio?tab=agents");
    assert.equal(studio.status, 200);
    assert.match(await studio.response.text(), /Opening candidate studio/);
    assert.equal((await session("POST", idToken("google-user"))).status, 503);
    assert.equal((await visit("/login")).status, 200);
    for (const [name, value] of [
      ["VERCEL_ENV", "preview"],
      ["VERCEL_ENV", "production"],
      ["TAYO_REQUIRE_STUDIO_SIGN_IN", "true"],
    ]) {
      const previous = process.env[name];
      process.env[name] = value;
      try {
        assert.equal((await visit("/studio?tab=agents")).to, "/login?next=/studio%3Ftab%3Dagents");
        assert.equal((await visit("/api/studio/jobs?board=stripe")).status, 503);
        assert.match(await (await visit("/login")).response.text(), /Studio sign-in is temporarily unavailable/);
      } finally {
        if (previous === undefined) delete process.env[name];
        else process.env[name] = previous;
      }
    }
  } finally {
    for (const [name, value] of saved) if (value !== undefined) process.env[name] = value;
  }
  assert.equal((await visit("/studio?tab=agents")).status, 307);
});
