import test from "node:test";
import assert from "node:assert/strict";
import { offerGuestTransfer, readGuestTransfer, discardGuestTransfer, onGuestTransfer } from "../src/lib/account/guest-handoff.ts";
import { summarizeSubscriptions } from "../src/lib/account/plan-state.ts";
import { claudeNeedsPlus, hasActivePlus, studioRole } from "../src/lib/account/access.ts";

test("guest import is explicit, one-account only, ephemeral and dismissible", async () => {
  let changes = 0;
  const unsub = onGuestTransfer(() => changes++);
  const source={source:"Guest resume", applications:[]};
  const cloud={source:"Already in account"};
  offerGuestTransfer("alice",source);
  assert.equal(readGuestTransfer("bob"),null);
  assert.equal(readGuestTransfer("alice").value,source);
  assert.equal(cloud.source,"Already in account");
  discardGuestTransfer();
  assert.equal(readGuestTransfer("alice"),null);
  offerGuestTransfer("alice",source,5);
  await new Promise(resolve => setTimeout(resolve,15));
  assert.equal(readGuestTransfer("alice"),null);
  assert.equal(changes,4);
  unsub();
});
const futureSeconds = Math.floor(Date.now() / 1000) + 3600;
const item=(price,product)=>({id:"si_"+price,current_period_end:futureSeconds,price:{id:price,product}});
const sub=(id,status,price,product="prod_plus")=>({id,status,items:{data:[item(price,product)],has_more:false}});
const plan={product:"prod_plus",prices:new Set(["price_current","price_retired_other_product"])};
async function* multipage(...pages) {for(const page of pages) for(const row of page) yield row;}
const noItems=()=>multipage();
test("grandfathered paid and trial subscriptions survive new checkout prices and deep histories",async()=>{
  const recent=Array.from({length:100},(_,i)=>sub("sub_"+i,"canceled","old_"+i));
  for(const [price,product,status] of [["obsolete","prod_plus","active"],["price_retired_other_product","prod_previous","trialing"]]) {
    const history=multipage(recent,[sub("sub_old",status,price,product)]);
    assert.deepEqual(await summarizeSubscriptions(history,plan,noItems),{plan:"plus",subscriptionStatus:status,hasOpenSubscription:true,accessUntil:futureSeconds*1000});
  }
});
test("canceled history allows a new checkout, another product grants no access, and a past-due plan routes to billing",async()=>{
  const history=[sub("third-party","active","other","prod_other"),sub("closed","canceled","previous")];
  assert.deepEqual(await summarizeSubscriptions(multipage(history),plan,noItems),{plan:"free",subscriptionStatus:"canceled",hasOpenSubscription:false});
  assert.deepEqual(await summarizeSubscriptions(multipage(history,[sub("late","past_due","previous")]),plan,noItems),{plan:"free",subscriptionStatus:"past_due",hasOpenSubscription:true});
});
test("checks additional subscription item pages when the first page contains another product",async()=>{
  const mixed=sub("older","active","other","prod_other"); mixed.items.has_more=true;
  const remaining=(id,cursor)=>{assert.equal(id,"older");assert.equal(cursor,"si_other");return multipage([item("archived","prod_plus")]);};
  assert.equal((await summarizeSubscriptions(multipage([mixed]),plan,remaining)).plan,"plus");
});

test("a stale active subscription cannot grant access after its paid term", async () => {
  const snapshot = sub("stale", "active", "price_current");
  const elapsed = await summarizeSubscriptions(multipage([snapshot]), plan, noItems, futureSeconds * 1000);
  assert.equal(elapsed.plan, "free");
  assert.equal(elapsed.hasOpenSubscription, true);
  assert.equal(hasActivePlus({ plan: "plus", subscriptionStatus: "active", accessUntil: futureSeconds * 1000 }, futureSeconds * 1000), false);
  assert.equal(hasActivePlus({ plan: "plus", subscriptionStatus: "active" }), false);
  assert.equal(hasActivePlus({ plan: "plus", subscriptionStatus: "trialing", accessUntil: futureSeconds * 1000 }), true);
});

test("legacy Stripe periods are accepted only when the matching item has no period", async () => {
  const legacy = {...sub("legacy", "active", "price_current"), current_period_end: futureSeconds};
  delete legacy.items.data[0].current_period_end;
  assert.equal((await summarizeSubscriptions(multipage([legacy]), plan, noItems)).accessUntil, futureSeconds * 1000);
  legacy.items.data[0].current_period_end = futureSeconds - 3600;
  assert.equal((await summarizeSubscriptions(multipage([legacy]), plan, noItems)).plan, "free");
});

test("roles use exact verified account IDs and hosted deployments gate Claude", () => {
  const config = { TAYO_OWNER_UID: "owner-id", TAYO_DEVELOPER_UIDS: " dev-a, dev-b " };
  const google = uid => ({ uid, firebase: { sign_in_provider: "google.com" }, email_verified: true });
  assert.equal(studioRole(google("owner-id"), config), "owner");
  assert.equal(studioRole(google("dev-b"), config), "developer");
  assert.equal(studioRole(google("dev"), config), "student");
  assert.equal(studioRole(google(""), config), "student");
  assert.equal(studioRole({ ...google("owner-id"), email_verified: false }, config), "student");
  assert.equal(studioRole({ uid: "owner-id", firebase: { sign_in_provider: "github.com" }, email_verified: true }, config), "student");
  assert.equal(claudeNeedsPlus({ VERCEL_ENV: "production" }), true);
  assert.equal(claudeNeedsPlus({ VERCEL_ENV: "preview" }), true);
  assert.equal(claudeNeedsPlus({}), false);
});
