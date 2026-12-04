import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { initializeApp, deleteApp } from "firebase/app";
import { connectFirestoreEmulator, doc, getDocFromServer, getFirestore, serverTimestamp, setDoc, deleteDoc, setLogLevel } from "firebase/firestore";
import { initializeApp as initializeAdmin, deleteApp as deleteAdmin } from "firebase-admin/app";
import { getFirestore as adminStore } from "firebase-admin/firestore";
import { reconcileSubscription } from "../src/lib/account/reconcile.ts";

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host || !/^(localhost|127\.0\.0\.1):\d+$/.test(host)) throw Error("Start a local Firestore emulator before running this test.");
const [hostname, port] = host.split(":");
const projectId = "demo-tayo-account-test";
const clients = [];
let admin;
let alice;
let bob;
let guest;
const payload = () => ({ data: JSON.stringify({profile:"Example profile"}), updatedAt:serverTimestamp() });
const current = (db, uid) => doc(db, "users", uid, "workspace", "current");
const version = (db, uid, name="one") => doc(db, "users", uid, "versions", name);
const denied = error => error.code === "permission-denied";

function client(uid, provider = "google.com", verified = false) {
  const app = initializeApp({projectId, apiKey:"demo-key", appId:"demo"}, [uid || "guest", provider, verified].join("-"));
  clients.push(app);
  const db = getFirestore(app);
  const mockUserToken = {sub:uid, email_verified:verified, firebase:{sign_in_provider:provider}};
  connectFirestoreEmulator(db, hostname, Number(port), uid ? {mockUserToken} : {});
  return db;
}

before(async () => {
  setLogLevel("silent");
  await fetch(`http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`, {method:"DELETE"});
  admin = initializeAdmin({projectId},"rule-tests");
  alice=client("alice"); bob=client("bob"); guest=client();
});
after(async () => { await Promise.all(clients.map(deleteApp)); await deleteAdmin(admin); });

test("owners can replace and restore their current workspace", async () => {
  await setDoc(current(alice,"alice"), payload());
  assert.equal((await getDocFromServer(current(alice,"alice"))).exists(), true);
});
test("visitors and different accounts cannot read, write or erase a workspace", async () => {
  for (const db of [guest,bob]) {
    await assert.rejects(getDocFromServer(current(db,"alice")),denied);
    await assert.rejects(setDoc(current(db,"alice"),payload()),denied);
    await assert.rejects(deleteDoc(current(db,"alice")),denied);
  }
});

test("GitHub and password users need a verified address to use their workspace", async () => {
  for (const provider of ["github.com", "password"]) {
    const uid = "owner-" + provider;
    const verified = client(uid, provider, true);
    const unverified = client(uid, provider, false);
    await setDoc(current(verified, uid), payload());
    assert.equal((await getDocFromServer(current(verified, uid))).exists(), true);
    await assert.rejects(getDocFromServer(current(unverified, uid)), denied);
    await assert.rejects(setDoc(current(unverified, uid), payload()), denied);
  }
});
test("snapshot validation rejects arbitrary fields, size and client time", async () => {
  for(const values of [{...payload(), extra:1}, {...payload(),data:"a".repeat(380001)}, {...payload(),updatedAt:0}]) {
    await assert.rejects(setDoc(current(alice,"alice"),values),denied);
  }
});
test("entitlements and private server collections cannot be forged or inspected", async () => {
  await assert.rejects(setDoc(doc(alice,"entitlements","alice"),{plan:"plus"}),denied);
  for (const collection of ["billingAccounts","billingCustomers","billingEvents","shieldRooms"]) {
    await assert.rejects(getDocFromServer(doc(alice,collection,"test")),denied);
    await assert.rejects(setDoc(doc(alice,collection,"test"),{}),denied);
  }
  await assert.rejects(getDocFromServer(doc(bob,"entitlements","alice")),denied);
});
test("only Plus can write checkpoints; downgraded owners can recover and delete them", async () => {
  const entitlement = adminStore(admin).doc("entitlements/alice");
  await assert.rejects(setDoc(version(alice,"alice"),payload()),denied);
  await entitlement.set({plan:"plus",subscriptionStatus:"active",accessUntil:Date.now()+60000});
  await setDoc(version(alice,"alice"),payload());
  await assert.rejects(setDoc(version(alice,"alice","four"),payload()),denied);
  await assert.rejects(getDocFromServer(version(bob,"alice")),denied);
  await entitlement.set({plan:"plus",subscriptionStatus:"active",accessUntil:Date.now()-1000});
  await assert.rejects(setDoc(version(alice,"alice"),payload()),denied);
  await entitlement.set({plan:"free"});
  await assert.rejects(setDoc(version(alice,"alice"),payload()),denied);
  assert.equal((await getDocFromServer(version(alice,"alice"))).exists(),true);
  await deleteDoc(version(alice,"alice"));
  await deleteDoc(current(alice,"alice"));
});

test("billing reconciliation tolerates repeated, stale and failed provider deliveries", async () => {
  const db = adminStore(admin);
  const uid = "billing-user";
  const customer = "cus_fixture";
  await db.doc("billingCustomers/"+customer).set({uid});
  let canonical = {plan:"plus",subscriptionStatus:"active"};
  let reads = 0;
  const lookup = async id => { assert.equal(id,customer); reads++; return canonical; };
  const access = async () => (await db.doc("entitlements/"+uid).get()).data()?.plan;
  await Promise.all([1,2].map(() => reconcileSubscription(db,"evt_repeat",customer,lookup)));
  assert.equal(await access(),"plus");
  const readsAfterCommit = reads;
  await reconcileSubscription(db,"evt_repeat",customer,lookup);
  assert.equal(reads,readsAfterCommit);
  canonical = {plan:"free",subscriptionStatus:"canceled"};
  await reconcileSubscription(db,"evt_cancel",customer,lookup);
  await reconcileSubscription(db,"evt_old",customer,lookup);
  assert.equal(await access(),"free");
  await assert.rejects(reconcileSubscription(db,"evt_retry",customer,async () => { throw Error("Temporary provider failure"); }));
  assert.equal((await db.doc("billingEvents/evt_retry").get()).exists,false);
  canonical = {plan:"plus",subscriptionStatus:"trialing"};
  await reconcileSubscription(db,"evt_retry",customer,lookup);
  assert.equal(await access(),"plus");
  await reconcileSubscription(db,"evt_foreign","another_customer",lookup);
  assert.equal((await db.doc("billingEvents/evt_foreign").get()).exists,false);
});
