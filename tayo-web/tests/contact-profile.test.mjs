import assert from "node:assert/strict";
import { test } from "node:test";
import { contactFromAccount, contactFromPeople, importEmptyContactFields } from "../src/lib/account/contact-profile.ts";

test("only verified Google email and existing basic identity fields are prefilled", () => {
  assert.deepEqual(contactFromAccount({
    displayName: "  Asha  Rao ", email: "verified@example.test", emailVerified: true, phoneNumber: null,
  }), { firstName: "Asha", lastName: "Rao", email: "verified@example.test", phone: "" });
  assert.equal(contactFromAccount({
    displayName: "Asha", email: "unverified@example.test", emailVerified: false, phoneNumber: null,
  }).email, "");
});

test("Google contact import uses primary profile details and preserves edits", () => {
  const google = contactFromPeople({
    phoneNumbers: [{ value: "1234" }, { metadata: { primary: true }, canonicalForm: "+910000000000" }],
    addresses: [{ city: "Mumbai", postalCode: "400001", streetAddress: "12 Sample Street" }],
  });
  const merged = importEmptyContactFields({ phone: "555", city: "Pune", region: "Maharashtra" }, google);
  assert.equal(google.phone, "+910000000000");
  assert.deepEqual(merged, { phone: "555", city: "Pune", region: "Maharashtra", address: "12 Sample Street", postalCode: "400001" });
});
