import test from "node:test";
import assert from "node:assert/strict";
test("optional OS observations preserve privacy, retain unknowns and never block a clear name check",()=>{
  const report={...checker(),observations:{protectedWindows:2,virtualInputPresent:true,deviceNames:["example"]}};
  const parsed=readCheck(report,now);
  assert.deepEqual(parsed.observations,{protectedWindows:2,virtualInputPresent:true});
  let r=transition(newRoom("Designer","desktop",now),"candidate",{type:"consent"},now);
  r=transition(r,"candidate",{type:"check",report},now);
  assert.equal(r.stage,"ready");
  assert.match(reportText(r),/Virtual audio input: present/);
  assert.throws(()=>readCheck({...checker(),observations:{protectedWindows:-1,virtualInputPresent:"unknown"}},now));
  assert.equal(readCheck({...checker(),observations:{protectedWindows:null,virtualInputPresent:null}},now).observations.protectedWindows,null);
});
import {
  newRoom,
  readCheck,
  transition,
  reportText,
} from "../src/lib/shield/model.ts";
const now = Date.parse("2026-11-26T12:00:00Z");
const checker = (at = now, matches = []) => ({
  schema: "tayo.checker.v1",
  platform: "Windows",
  at: new Date(at).toISOString(),
  matches,
});
test("desktop room gates on consent, fresh exported evidence and host role", () => {
  let r = newRoom("Engineer", "desktop", now);
  assert.throws(() => transition(r, "host", { type: "consent" }, now));
  r = transition(r, "candidate", { type: "consent" }, now);
  assert.throws(() => transition(r, "host", { type: "start" }, now));
  r = transition(
    r,
    "candidate",
    { type: "check", report: checker(now, ["Cluely"]) },
    now,
  );
  assert.equal(r.stage, "invited");
  r = transition(
    r,
    "candidate",
    { type: "check", report: checker(now + 1000) },
    now + 1000,
  );
  assert.throws(() => transition(r, "host", { type: "start" }, now + 310000));
  assert.throws(() =>
    transition(r, "candidate", { type: "start" }, now + 1000),
  );
  r = transition(r, "host", { type: "start" }, now + 1000);
  r = transition(r, "host", { type: "probe", index: 1 }, now + 1000);
  assert.match(reportText(r), /Which alternative/);
  r = transition(r, "host", { type: "end" }, now + 1000);
  assert.throws(() =>
    transition(r, "host", { type: "probe", index: 1 }, now + 1000),
  );
});
test("browser session identifies its evidence and expires", () => {
  let r = transition(
    newRoom("Design", "browser", now),
    "candidate",
    { type: "consent" },
    now,
  );
  assert.throws(() =>
    transition(r, "candidate", { type: "check", report: checker() }, now),
  );
  assert.throws(() => transition(r, "host", { type: "start" }, r.expires));
  r = transition(r, "host", { type: "start" }, now);
  assert.match(reportText(r), /session workflow only/);
});
test("reports discard extra payload and reject unknown data and stale checks", () => {
  assert.deepEqual(readCheck({ ...checker(), screen: "irrelevant" }, now), {
    ...checker(),
    at: new Date(now).toISOString(),
  });
  assert.throws(() => readCheck(checker(now, ["other app"]), now));
  assert.throws(() => readCheck(checker(now - 301000), now));
  assert.throws(() => readCheck(checker(now + 31000), now));
});
test("the downloaded record calls a clean checker report self-reported and unsigned, never proof", () => {
  let r = transition(
    newRoom("Engineer", "desktop", now),
    "candidate",
    { type: "consent" },
    now,
  );
  r = transition(r, "candidate", { type: "check", report: checker(now) }, now);
  const record = reportText(r);
  assert.match(
    record,
    /Evidence: candidate-supplied app-name report \(Windows\), self-reported and not signed/,
  );
  assert.match(record, /Candidate report has no listed app matches/);
  assert.doesNotMatch(record, /proof|proven|verified|tamper|guarantee|certif/i);
  // The notice the candidate agrees to changed when deleting became the interviewer's alone.
  assert.match(record, /Candidate agreed to the session notice, version 2/);
});
