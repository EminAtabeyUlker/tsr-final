// Tests for the new alert module (FR-09, FR-10).
const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { startApplication } = require("./helper");

let app;
before(async () => { app = await startApplication(); });
beforeEach(() => app.reset());
after(() => app.stop());

// Moves the quote of a request so that it was created the given number of days ago.
const setQuoteAge = (requestId, days) => app.query(
  "UPDATE quote SET created_at = CURRENT_DATE - $2::int + TIME '10:00' WHERE request_id = $1",
  [requestId, days]);
const alertIds = async () => (await app.get("alerts")).quotes.map((quote) => quote.request_id);

test("TC-10 FR-09 a quote pending for exactly 3 days is in the alert", async () => {
  await setQuoteAge(3, 3);
  const alerts = await app.get("alerts");
  assert.equal(alerts.count, 1);
  assert.deepEqual(alerts.quotes[0], {
    request_id: 3, customer: "Burak Sahin", phone: "0500 000 00 02", amount: "1450.00", days_waiting: 3,
  });
});

test("TC-11 FR-09 a quote pending for 2 days is not in the alert", async () => {
  await setQuoteAge(3, 2);
  assert.deepEqual(await app.get("alerts"), { afterDays: 3, count: 0, quotes: [] });
});

test("TC-12 FR-10 the alert disappears after the customer accepts the quote", async () => {
  assert.deepEqual(await alertIds(), [3]);
  const accepted = await app.post("requests/3/decision", { decision: "ACCEPTED" });
  assert.equal(accepted.status, 200);
  assert.deepEqual(await alertIds(), []);
});

test("TC-13 FR-10 an old quote that was declined is not in the alert", async () => {
  await setQuoteAge(9, 30);
  assert.deepEqual(await alertIds(), [3]);
});

test("TC-14 FR-10 a rejected action does not remove the alert", async () => {
  const invalid = await app.post("requests/3/decision", { decision: "MAYBE" });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error, "Decision must be ACCEPTED or DECLINED");
  assert.deepEqual(await alertIds(), [3]);
});
