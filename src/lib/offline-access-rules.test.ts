import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { accountEntryAllowed, linkDecision, offlineCodeWindow } from "./offline-access-rules";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 3);

describe("app code period", () => {
  it("keeps the trial at one day for a new account", () => {
    const trialEnd = now + DAY - 5_000;
    assert.deepEqual(offlineCodeWindow({ now, days: 1, subscriptionEnd: trialEnd, permanent: false, active: true }), { codeEnd: trialEnd, newSubscriptionEnd: null });
  });

  it("reopens a closed account until the new code ends", () => {
    assert.deepEqual(offlineCodeWindow({ now, days: 30, subscriptionEnd: now - DAY, permanent: false, active: true }), { codeEnd: now + 30 * DAY, newSubscriptionEnd: now + 30 * DAY });
    assert.deepEqual(offlineCodeWindow({ now, days: 1, subscriptionEnd: now - DAY, permanent: false, active: true }), { codeEnd: now + DAY, newSubscriptionEnd: now + DAY });
  });

  it("does not shorten or change a longer running subscription", () => {
    assert.deepEqual(offlineCodeWindow({ now, days: 30, subscriptionEnd: now + 90 * DAY, permanent: false, active: true }), { codeEnd: now + 30 * DAY, newSubscriptionEnd: null });
  });

  it("lengthens a trial when a paid period is chosen", () => {
    assert.deepEqual(offlineCodeWindow({ now, days: 30, subscriptionEnd: now + DAY, permanent: false, active: true }), { codeEnd: now + 30 * DAY, newSubscriptionEnd: now + 30 * DAY });
  });

  it("leaves a permanent account untouched", () => {
    assert.deepEqual(offlineCodeWindow({ now, days: 90, subscriptionEnd: 0, permanent: true, active: true }), { codeEnd: now + 90 * DAY, newSubscriptionEnd: null });
  });
});

describe("mandatory Google/Apple link", () => {
  const pending = { sub: "user-1", email: "a@gmail.com" };

  it("asks nothing from a device that was not opened by a code", () => {
    assert.equal(linkDecision(null, { id: "user-2", providers: ["email"] }, false), "none");
  });

  it("keeps asking until Google or Apple is linked to the same account", () => {
    assert.equal(linkDecision(pending, null, false), "wait");
    assert.equal(linkDecision(pending, { id: "user-1", providers: ["email"] }, false), "wait");
    assert.equal(linkDecision(pending, { id: "user-1", providers: ["email", "google"] }, true), "linked");
    assert.equal(linkDecision(pending, { id: "user-1", providers: ["apple"] }, true), "linked");
  });

  it("refuses another person's Google account on the link screen", () => {
    assert.equal(linkDecision(pending, { id: "user-2", providers: ["google"] }, true), "wrong_account");
  });

  it("lets the user switch account from the sign-in page", () => {
    assert.equal(linkDecision(pending, { id: "user-2", providers: ["google"] }, false), "switched_account");
  });
});

describe("who may enter with an account", () => {
  it("lets the admin in without a code", () => {
    assert.equal(accountEntryAllowed({ isAdmin: true, openedByCode: false }), true);
  });

  it("refuses any other account that has no code on this phone", () => {
    assert.equal(accountEntryAllowed({ isAdmin: false, openedByCode: false }), false);
  });

  it("lets an account in on the phone its code opened", () => {
    assert.equal(accountEntryAllowed({ isAdmin: false, openedByCode: true }), true);
  });

  it("does not put anyone out while the role cannot be read", () => {
    assert.equal(accountEntryAllowed({ isAdmin: null, openedByCode: false }), true);
  });
});
