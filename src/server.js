// Web server: serves the page in public/ and the JSON API the page uses.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const service = require("./service");
const { overdueQuotes } = require("./alerts");
const { createPool } = require("./db");

const FILES = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/style.css": ["style.css", "text/css; charset=utf-8"],
};

// POST /api/requests/<id>/<action>
const ACTIONS = {
  assign: service.assignTechnician,
  quote: service.createQuote,
  decision: service.decideQuote,
  start: service.startRepair,
  complete: service.completeRepair,
  deliver: service.deliverDevice,
};

async function readJson(request) {
  let text = "";
  for await (const chunk of request) {
    text += chunk;
    if (text.length > 10000) throw new service.InputError("The request is too large");
  }
  try {
    return text === "" ? {} : JSON.parse(text);
  } catch {
    throw new service.InputError("The request is not valid JSON");
  }
}

async function handleApi(pool, request, url) {
  const route = `${request.method} ${url.pathname}`;
  if (route === "GET /api/people") return service.listPeople(pool);
  if (route === "GET /api/requests") return service.listRequests(pool);
  if (route === "GET /api/quotes/pending") return service.pendingQuotes(pool);
  if (route === "GET /api/alerts") return overdueQuotes(pool);
  if (route === "GET /api/requests/open") {
    return service.openRequestsOf(pool, url.searchParams.get("technicianId"));
  }
  if (route === "POST /api/requests") return service.openRequest(pool, await readJson(request));

  const match = url.pathname.match(/^\/api\/requests\/(\d+)\/([a-z]+)$/);
  if (request.method === "POST" && match && Object.hasOwn(ACTIONS, match[2])) {
    const requestId = service.requiredId(match[1], "Request");
    return ACTIONS[match[2]](pool, requestId, await readJson(request));
  }
  return null;
}

// Input errors and rules rejected by the database (trigger, CHECK, UNIQUE, foreign key)
function isRejected(error) {
  return error instanceof service.InputError || error.code === "P0001" || /^2[23]/.test(error.code ?? "");
}

function createServer(pool) {
  return http.createServer(async (request, response) => {
    const url = new URL(request.url, "http://localhost");
    const send = (status, body) => {
      response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
      response.end(JSON.stringify(body));
    };
    try {
      if (request.method === "GET" && Object.hasOwn(FILES, url.pathname)) {
        const [file, type] = FILES[url.pathname];
        response.writeHead(200, { "Content-Type": type });
        response.end(fs.readFileSync(path.join(__dirname, "..", "public", file)));
        return;
      }
      const result = await handleApi(pool, request, url);
      if (result === null) send(404, { error: "Not found" });
      else send(200, result);
    } catch (error) {
      if (isRejected(error)) {
        send(400, { error: error.message });
      } else {
        console.error(error);
        send(500, { error: "Unexpected server error" });
      }
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.APP_PORT || 3000);
  // 127.0.0.1: only this computer can open the application
  createServer(createPool()).listen(port, "127.0.0.1", () => {
    console.log(`Application is running: http://localhost:${port}`);
  });
}

module.exports = { createServer };
