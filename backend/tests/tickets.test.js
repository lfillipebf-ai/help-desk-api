const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

let app;
let server;
let baseUrl;
let closeDatabase;
let temporaryDirectory;

before(async () => {
  temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "help-desk-tests-"));
  process.env.HELP_DESK_DB_PATH = path.join(temporaryDirectory, "test.db");
  process.env.FRONTEND_ORIGIN = "http://localhost:5173";

  app = require("../src/server");
  closeDatabase = require("../src/database").close;
  await new Promise(resolve => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  if (closeDatabase) await closeDatabase();
  if (temporaryDirectory) fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});

async function request(route, options) {
  const response = await fetch(`${baseUrl}${route}`, options);
  const data = response.status === 204 ? null : await response.json();
  return { response, data };
}

const validTicket = {
  title: "Computador não liga",
  description: "O equipamento não apresenta sinal de energia.",
  requester: "Ana Souza",
  category: "Hardware",
  priority: "Urgente"
};

test("informa que a API está online", async () => {
  const { response, data } = await request("/");
  assert.equal(response.status, 200);
  assert.equal(data.status, "online");
});

test("cria um chamado válido e retorna HTTP 201", async () => {
  const { response, data } = await request("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(validTicket)
  });
  assert.equal(response.status, 201);
  assert.equal(data.title, validTicket.title);
  assert.equal(data.status, "Aberto");
  assert.ok(data.id > 0);
});

test("rejeita campos obrigatórios vazios e prioridade inválida", async () => {
  const emptyTitle = await request("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...validTicket, title: "   " })
  });
  assert.equal(emptyTitle.response.status, 400);

  const invalidPriority = await request("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...validTicket, priority: "Crítica" })
  });
  assert.equal(invalidPriority.response.status, 400);
});

test("lista chamados e aplica filtros", async () => {
  const { response, data } = await request("/api/tickets?status=Aberto&priority=Urgente&search=Computador");
  assert.equal(response.status, 200);
  assert.equal(data.length, 1);
  assert.equal(data[0].requester, "Ana Souza");

  const invalidFilter = await request("/api/tickets?status=Inexistente");
  assert.equal(invalidFilter.response.status, 400);
});

test("consulta e atualiza um chamado existente", async () => {
  const created = await request("/api/tickets/1");
  assert.equal(created.response.status, 200);

  const updated = await request("/api/tickets/1", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "Em andamento" })
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.data.status, "Em andamento");

  const invalidUpdate = await request("/api/tickets/1", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "Concluído" })
  });
  assert.equal(invalidUpdate.response.status, 400);
});

test("rejeita IDs inválidos e retorna 404 para chamados inexistentes", async () => {
  const invalidId = await request("/api/tickets/abc");
  assert.equal(invalidId.response.status, 400);

  const missing = await request("/api/tickets/9999");
  assert.equal(missing.response.status, 404);
});

test("retorna indicadores e exclui chamados", async () => {
  const stats = await request("/api/tickets/stats");
  assert.equal(stats.response.status, 200);
  assert.equal(stats.data.total, 1);

  const deleted = await request("/api/tickets/1", { method: "DELETE" });
  assert.equal(deleted.response.status, 204);

  const missing = await request("/api/tickets/1", { method: "DELETE" });
  assert.equal(missing.response.status, 404);
});
