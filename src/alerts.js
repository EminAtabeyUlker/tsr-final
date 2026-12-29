// Alert module (FR-09 and FR-10).
// A quote is overdue when the customer has not decided for 3 calendar days or more.
const ALERT_AFTER_DAYS = 3;

// The rule is evaluated from the current data on every call, nothing is stored.
async function overdueQuotes(pool) {
  const result = await pool.query(
    `SELECT r.request_id, c.full_name AS customer, c.phone, q.amount::text AS amount,
            CURRENT_DATE - q.created_at::date AS days_waiting
     FROM quote q
     JOIN service_request r ON r.request_id = q.request_id
     JOIN device d ON d.device_id = r.device_id
     JOIN customer c ON c.customer_id = d.customer_id
     WHERE q.status = 'PENDING'
       AND CURRENT_DATE - q.created_at::date >= $1::int
     ORDER BY q.created_at`,
    [ALERT_AFTER_DAYS]);
  return { afterDays: ALERT_AFTER_DAYS, count: result.rows.length, quotes: result.rows };
}

module.exports = { overdueQuotes };
