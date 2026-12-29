// Page logic: loads the lists from the API and sends the user's actions.
const $ = (id) => document.getElementById(id);

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
  const response = await fetch(`/api/${path}`, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function showMessage(text, kind) {
  $("message").textContent = text;
  $("message").className = kind;
  $("message").hidden = false;
}

// Creates an element. Text is set with textContent, so user input is never read as HTML.
function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function fillTable(id, rows, columns) {
  $(id).replaceChildren(...rows.map((row) => {
    const line = el("tr");
    for (const column of columns) {
      const cell = el("td");
      cell.append(typeof column === "function" ? column(row) : String(row[column] ?? "-"));
      line.append(cell);
    }
    return line;
  }));
  if (rows.length === 0) {
    const cell = el("td", "No records", "empty");
    cell.colSpan = columns.length;
    const line = el("tr");
    line.append(cell);
    $(id).append(line);
  }
}

function fillSelect(select, people) {
  select.replaceChildren(...people.map((person) => new Option(person.name, person.id)));
}

// Sends one action, shows the result and loads the lists again.
async function run(action, successText) {
  try {
    await action();
    showMessage(successText, "ok");
  } catch (error) {
    showMessage(error.message, "error");
    return false;
  }
  await refresh();
  return true;
}

let people = { customers: [], technicians: [] };

// The controls for the next step depend on the status of the request.
function nextStep(row) {
  const box = el("div", "", "step");
  const button = (text, action, body, className = "") => {
    const node = el("button", text, className);
    node.onclick = () => run(
      () => api(`requests/${row.request_id}/${action}`, body()),
      `Request ${row.request_id}: ${text} saved`);
    box.append(node);
  };
  if (row.status === "NEW") {
    const select = el("select");
    select.ariaLabel = "Technician";
    fillSelect(select, people.technicians);
    box.append(select);
    button("Assign", "assign", () => ({ technicianId: select.value }));
  } else if (row.status === "ASSIGNED") {
    const diagnosis = el("input");
    diagnosis.placeholder = "Diagnosis";
    const amount = el("input", "", "amount");
    amount.placeholder = "Amount";
    box.append(diagnosis, amount);
    button("Create quote", "quote", () => ({ diagnosis: diagnosis.value, amount: amount.value }));
  } else if (row.status === "QUOTED") {
    button("Accept", "decision", () => ({ decision: "ACCEPTED" }));
    button("Decline", "decision", () => ({ decision: "DECLINED" }), "second");
  } else if (row.status === "APPROVED") {
    button("Start repair", "start", () => ({}));
  } else if (row.status === "IN_REPAIR") {
    button("Complete repair", "complete", () => ({}));
  } else if (row.status === "REPAIRED") {
    button("Deliver device", "deliver", () => ({}));
  } else {
    box.append(el("span", "Closed", "empty"));
  }
  return box;
}

const statusBadge = (row) => el("span", row.status, "status");

async function loadOpenRequests() {
  const rows = await api(`requests/open?technicianId=${$("technician").value}`);
  fillTable("open-requests", rows, ["request_id", "customer", "device", statusBadge, "created_at"]);
}

// FR-09 and FR-10: shows the alert only while at least one quote is overdue.
async function loadAlerts() {
  const alerts = await api("alerts");
  $("alert").hidden = alerts.count === 0;
  $("alert-title").textContent =
    `Alert: ${alerts.count} quote(s) waiting ${alerts.afterDays} days or more for a customer decision`;
  $("alert-list").replaceChildren(...alerts.quotes.map((quote) => el("li",
    `Request ${quote.request_id}, ${quote.customer}, ${quote.phone}, ${quote.amount} TL, waiting ${quote.days_waiting} days`)));
}

async function refresh() {
  fillTable("requests", await api("requests"),
    ["request_id", "customer", "device", statusBadge, "technician", "amount", nextStep]);
  fillTable("pending-quotes", await api("quotes/pending"),
    ["request_id", "customer", "phone", "amount", "quoted_at"]);
  await loadOpenRequests();
  await loadAlerts();
}

$("new-request").onsubmit = async (event) => {
  event.preventDefault();
  const form = event.target;
  const saved = await run(() => api("requests", Object.fromEntries(new FormData(form))), "Service request opened");
  if (saved) form.reset();
};
$("technician").onchange = () => loadOpenRequests().catch((error) => showMessage(error.message, "error"));

async function start() {
  people = await api("people");
  fillSelect($("customer"), people.customers);
  fillSelect($("technician"), people.technicians);
  await refresh();
}
start().catch((error) => showMessage(error.message, "error"));
