// Business functions of the midterm scope (FR-01 to FR-08).
// Every value from the user is sent as a query parameter ($1, $2, ...).

// An error caused by wrong input. The server returns it with status 400.
class InputError extends Error {}

function requiredText(value, name) {
  const text = String(value ?? "").trim();
  if (text === "") throw new InputError(`${name} is required`);
  return text;
}

function requiredId(value, name) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new InputError(`${name} is not valid`);
  return id;
}

// Runs several statements as one transaction: all of them are saved, or none.
async function inTransaction(pool, work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Changes the status of one request. The database trigger checks the order.
async function changeStatus(db, requestId, status, closes = false) {
  const result = await db.query(
    `UPDATE service_request
     SET status = $2, closed_at = CASE WHEN $3 THEN now()::timestamp ELSE closed_at END
     WHERE request_id = $1
     RETURNING request_id, status`,
    [requestId, status, closes],
  );
  if (result.rows.length === 0) throw new InputError(`Request ${requestId} was not found`);
  return result.rows[0];
}

// FR-01: open a service request
async function openRequest(pool, input) {
  const customerId = requiredId(input.customerId, "Customer");
  const type = requiredText(input.deviceType, "Device type");
  const brand = requiredText(input.brand, "Brand");
  const model = requiredText(input.model, "Model");
  const serialNo = requiredText(input.serialNo, "Serial number");
  const problem = requiredText(input.problem, "Problem description");
  if (problem.length < 10) {
    throw new InputError("Problem description must have at least 10 characters");
  }

  return inTransaction(pool, async (client) => {
    // A known device is used again (assumption A-02)
    const known = await client.query(
      "SELECT device_id, customer_id FROM device WHERE serial_no = $1", [serialNo]);
    let deviceId;
    if (known.rows.length > 0) {
      if (known.rows[0].customer_id !== customerId) {
        throw new InputError("This serial number belongs to another customer");
      }
      deviceId = known.rows[0].device_id;
    } else {
      const device = await client.query(
        `INSERT INTO device (customer_id, device_type, brand, model, serial_no)
         VALUES ($1, $2, $3, $4, $5) RETURNING device_id`,
        [customerId, type, brand, model, serialNo]);
      deviceId = device.rows[0].device_id;
    }
    const request = await client.query(
      `INSERT INTO service_request (device_id, problem_description)
       VALUES ($1, $2) RETURNING request_id, status`,
      [deviceId, problem]);
    return request.rows[0];
  });
}

// FR-02: assign a technician
async function assignTechnician(pool, requestId, input) {
  const technicianId = requiredId(input.technicianId, "Technician");
  const result = await pool.query(
    `UPDATE service_request
     SET status = 'ASSIGNED', technician_id = $2, assigned_at = now()
     WHERE request_id = $1 AND status = 'NEW'
     RETURNING request_id, status`,
    [requestId, technicianId]);
  if (result.rows.length === 0) throw new InputError("Only a NEW request can be assigned");
  return result.rows[0];
}

// FR-03: prepare a quote
async function createQuote(pool, requestId, input) {
  const diagnosis = requiredText(input.diagnosis, "Diagnosis");
  // Rounded to two decimals first, the same way the database stores it
  const amount = Math.round(Number(input.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new InputError("Quote amount must be greater than zero");
  }
  return inTransaction(pool, async (client) => {
    const request = await changeStatus(client, requestId, "QUOTED");
    await client.query(
      "INSERT INTO quote (request_id, diagnosis, amount) VALUES ($1, $2, $3)",
      [requestId, diagnosis, amount]);
    return request;
  });
}

// FR-04: the customer accepts or declines the quote
async function decideQuote(pool, requestId, input) {
  if (input.decision !== "ACCEPTED" && input.decision !== "DECLINED") {
    throw new InputError("Decision must be ACCEPTED or DECLINED");
  }
  const accepted = input.decision === "ACCEPTED";
  return inTransaction(pool, async (client) => {
    const quote = await client.query(
      `UPDATE quote SET status = $2, decided_at = now()
       WHERE request_id = $1 AND status = 'PENDING' RETURNING quote_id`,
      [requestId, input.decision]);
    if (quote.rows.length === 0) throw new InputError("This request has no pending quote");
    return changeStatus(client, requestId, accepted ? "APPROVED" : "CLOSED_DECLINED", !accepted);
  });
}

// FR-05 and FR-06: repair and delivery
const startRepair = (pool, requestId) => changeStatus(pool, requestId, "IN_REPAIR");
const completeRepair = (pool, requestId) => changeStatus(pool, requestId, "REPAIRED");
const deliverDevice = (pool, requestId) => changeStatus(pool, requestId, "DELIVERED", true);

// All requests for the main table
async function listRequests(pool) {
  const result = await pool.query(
    `SELECT r.request_id, c.full_name AS customer, d.brand || ' ' || d.model AS device,
            r.problem_description AS problem, r.status, t.full_name AS technician,
            q.amount::text AS amount, q.status AS quote_status,
            to_char(r.created_at, 'YYYY-MM-DD HH24:MI') AS created_at
     FROM service_request r
     JOIN device d ON d.device_id = r.device_id
     JOIN customer c ON c.customer_id = d.customer_id
     LEFT JOIN staff t ON t.staff_id = r.technician_id
     LEFT JOIN quote q ON q.request_id = r.request_id
     ORDER BY r.request_id DESC`);
  return result.rows;
}

// FR-07: open requests of one technician, oldest first
async function openRequestsOf(pool, technicianId) {
  const result = await pool.query(
    `SELECT r.request_id, c.full_name AS customer, d.brand || ' ' || d.model AS device,
            r.status, to_char(r.created_at, 'YYYY-MM-DD HH24:MI') AS created_at
     FROM service_request r
     JOIN device d ON d.device_id = r.device_id
     JOIN customer c ON c.customer_id = d.customer_id
     WHERE r.technician_id = $1 AND r.status NOT IN ('DELIVERED', 'CLOSED_DECLINED')
     ORDER BY r.created_at`,
    [requiredId(technicianId, "Technician")]);
  return result.rows;
}

// FR-08: quotes awaiting a customer decision, oldest first
async function pendingQuotes(pool) {
  const result = await pool.query(
    `SELECT r.request_id, c.full_name AS customer, c.phone, q.amount::text AS amount,
            to_char(q.created_at, 'YYYY-MM-DD HH24:MI') AS quoted_at
     FROM quote q
     JOIN service_request r ON r.request_id = q.request_id
     JOIN device d ON d.device_id = r.device_id
     JOIN customer c ON c.customer_id = d.customer_id
     WHERE q.status = 'PENDING'
     ORDER BY q.created_at`);
  return result.rows;
}

// Names for the drop-down lists
async function listPeople(pool) {
  const customers = await pool.query("SELECT customer_id AS id, full_name AS name FROM customer ORDER BY full_name");
  const technicians = await pool.query(
    "SELECT staff_id AS id, full_name AS name FROM staff WHERE role = 'TECHNICIAN' ORDER BY full_name");
  return { customers: customers.rows, technicians: technicians.rows };
}

module.exports = {
  InputError, requiredId, openRequest, assignTechnician, createQuote, decideQuote,
  startRepair, completeRepair, deliverDevice, listRequests, openRequestsOf, pendingQuotes, listPeople,
};
