// Tests for the existing functions (midterm scope, FR-01 to FR-08).
// Run before the alert module was added, and again after it (regression).
const { test, before, beforeEach, after } = require("node:test");
const assert = require("node:assert/strict");
const { startApplication } = require("./helper");

let app;
before(async () => { app = await startApplication(); });
beforeEach(() => app.reset());
after(() => app.stop());

const newRequest = (problem) => ({
  customerId: 1, deviceType: "Laptop", brand: "Acer", model: "Swift 3",
  serialNo: "ACR-SW3-0011", problem,
});
const statusOf = async (id) =>
  (await app.query("SELECT status FROM service_request WHERE request_id = $1", [id]))[0].status;

test("TC-01 FR-01 a valid request is saved with status NEW", async () => {
  const result = await app.post("requests", newRequest("Screen stays black after start"));
  assert.equal(result.status, 200);
  assert.equal(result.body.request_id, 11);
  assert.equal(await statusOf(11), "NEW");
});

test("TC-02 FR-01 a 9-character description is rejected, 10 characters are accepted", async () => {
  const short = await app.post("requests", newRequest("123456789"));
  assert.equal(short.status, 400);
  assert.equal(short.body.error, "Problem description must have at least 10 characters");
  const exact = await app.post("requests", newRequest("1234567890"));
  assert.equal(exact.status, 200);
});

test("TC-03 FR-02 a coordinator cannot be assigned as technician", async () => {
  const result = await app.post("requests/1/assign", { technicianId: 1 });
  assert.equal(result.status, 400);
  assert.equal(result.body.error, "Staff 1 is not a technician");
  assert.equal(await statusOf(1), "NEW");
});

test("TC-04 FR-03 a quote of 0 is rejected, 0.01 is accepted", async () => {
  const zero = await app.post("requests/2/quote", { diagnosis: "Screen replacement", amount: "0" });
  assert.equal(zero.status, 400);
  assert.equal(zero.body.error, "Quote amount must be greater than zero");
  assert.equal(await statusOf(2), "ASSIGNED");
  const smallest = await app.post("requests/2/quote", { diagnosis: "Screen replacement", amount: "0.01" });
  assert.equal(smallest.status, 200);
  assert.equal(await statusOf(2), "QUOTED");
});

test("TC-05 FR-05 repair cannot start while the quote is pending", async () => {
  const result = await app.post("requests/3/start");
  assert.equal(result.status, 400);
  assert.equal(result.body.error, "Status change from QUOTED to IN_REPAIR is not allowed");
  assert.equal(await statusOf(3), "QUOTED");
});

test("TC-06 FR-04 a declined quote closes the request and cannot be decided again", async () => {
  const declined = await app.post("requests/3/decision", { decision: "DECLINED" });
  assert.equal(declined.body.status, "CLOSED_DECLINED");
  const [row] = await app.query(
    `SELECT r.closed_at IS NOT NULL AS closed, q.status AS quote FROM service_request r
     JOIN quote q ON q.request_id = r.request_id WHERE r.request_id = 3`);
  assert.deepEqual(row, { closed: true, quote: "DECLINED" });
  const again = await app.post("requests/3/decision", { decision: "ACCEPTED" });
  assert.equal(again.status, 400);
  assert.equal(await statusOf(3), "CLOSED_DECLINED");
});

test("TC-07 FR-01 to FR-06 one request goes from NEW to DELIVERED", async () => {
  await app.post("requests", newRequest("Battery does not charge"));
  const steps = [
    ["assign", { technicianId: 2 }, "ASSIGNED"],
    ["quote", { diagnosis: "Battery replacement", amount: "1500" }, "QUOTED"],
    ["decision", { decision: "ACCEPTED" }, "APPROVED"],
    ["start", {}, "IN_REPAIR"],
    ["complete", {}, "REPAIRED"],
    ["deliver", {}, "DELIVERED"],
  ];
  for (const [action, body, expected] of steps) {
    const result = await app.post(`requests/11/${action}`, body);
    assert.equal(result.status, 200, `${action}: ${result.body.error}`);
    assert.equal(await statusOf(11), expected);
  }
});

test("TC-08 FR-07 open requests of Ahmet Yilmaz are 7, 5, 3 and 2", async () => {
  const rows = await app.get("requests/open?technicianId=2");
  assert.deepEqual(rows.map((row) => row.request_id), [7, 5, 3, 2]);
});

test("TC-09 FR-08 pending quotes are those of requests 3, 4 and 10", async () => {
  const rows = await app.get("quotes/pending");
  assert.deepEqual(rows.map((row) => row.request_id), [3, 4, 10]);
});

test("TC-15 FR-03 a quote of 0.001 is rejected with a clear message", async () => {
  const result = await app.post("requests/2/quote", { diagnosis: "Screen replacement", amount: "0.001" });
  assert.equal(result.status, 400);
  assert.equal(result.body.error, "Quote amount must be greater than zero");
  assert.equal(await statusOf(2), "ASSIGNED");
});
