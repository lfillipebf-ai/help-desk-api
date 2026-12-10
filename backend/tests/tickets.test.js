const { after, before, test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

let server;
let baseUrl;
let closeDatabase;
let temporaryDirectory;
let firstTicketId;

before(async () => {
  temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "help-desk-tests-"));
  process.env.HELP_DESK_DB_PATH = path.join(temporaryDirectory, "test.db");
  process.env.FRONTEND_ORIGIN = "http://localhost:5173";

  const app = require("../src/server");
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
  const text = response.status === 204 ? "" : await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }
  return { response, data };
}

function post(body) {
  return request("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
}

const validTicket = {
  title: "Computador não liga",
  description: "O equipamento não apresenta sinal de energia.",
  requester: "Ana Souza",
  category: "Hardware",
  priority: "Urgente"
};

test("API responde e aplica cabeçalhos básicos de segurança", async () => {
  const { response, data } = await request("/");
  assert.equal(response.status, 200);
  assert.equal(data.name, "Help Desk API");
  assert.equal(data.status, "online");
  assert.equal(response.headers.get("x-powered-by"), null);
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
});

test("rejeita corpos que não sejam objetos JSON", async () => {
  const arrayBody = await request("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify([validTicket])
  });
  assert.equal(arrayBody.response.status, 400);

  const nullBody = await request("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "null"
  });
  assert.equal(nullBody.response.status, 400);
});

test("cria chamado válido com status inicial e valores informados", async () => {
  const { response, data } = await post(validTicket);
  assert.equal(response.status, 201);
  assert.equal(data.title, validTicket.title);
  assert.equal(data.requester, validTicket.requester);
  assert.equal(data.priority, "Urgente");
  assert.equal(data.status, "Aberto");
  assert.ok(data.id > 0);
  firstTicketId = data.id;
});

test("aplica valores padrão quando categoria e prioridade são omitidas", async () => {
  const { response, data } = await post({
    title: "Solicitação simples",
    description: "Descrição do chamado de teste.",
    requester: "Bruno Lima"
  });
  assert.equal(response.status, 201);
  assert.equal(data.category, "Outros");
  assert.equal(data.priority, "Média");
});

test("rejeita campos obrigatórios vazios, nulos ou com tipo incorreto", async () => {
  for (const invalid of [
    { ...validTicket, title: "   " },
    { ...validTicket, description: null },
    { ...validTicket, requester: 123 },
    { ...validTicket, category: "" },
    { ...validTicket, priority: "Crítica" }
  ]) {
    const { response } = await post(invalid);
    assert.equal(response.status, 400);
  }
});

test("rejeita campos desconhecidos e valores acima dos limites", async () => {
  const unknown = await post({ ...validTicket, isAdmin: true });
  assert.equal(unknown.response.status, 400);

  const tooLong = await post({ ...validTicket, title: "x".repeat(121) });
  assert.equal(tooLong.response.status, 400);

  const unknownUpdate = await request(`/api/tickets/${firstTicketId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "Resolvido", owner: "alguém" })
  });
  assert.equal(unknownUpdate.response.status, 400);
});

test("lista chamados e combina filtros de status, prioridade e texto", async () => {
  const { response, data } = await request("/api/tickets?status=Aberto&priority=Urgente&search=Computador");
  assert.equal(response.status, 200);
  assert.equal(data.length, 1);
  assert.equal(data[0].id, firstTicketId);

  const invalidStatus = await request("/api/tickets?status=Inexistente");
  assert.equal(invalidStatus.response.status, 400);

  const repeatedSearch = await request("/api/tickets?search=ana&search=bruno");
  assert.equal(repeatedSearch.response.status, 400);

  const longSearch = await request(`/api/tickets?search=${"x".repeat(101)}`);
  assert.equal(longSearch.response.status, 400);
});

test("valida limites de todos os campos textuais e parâmetros repetidos", async () => {
  const invalidTickets = [
    { ...validTicket, description: "x".repeat(2001) },
    { ...validTicket, requester: "x".repeat(121) },
    { ...validTicket, category: "x".repeat(81) }
  ];
  for (const ticket of invalidTickets) {
    const { response } = await post(ticket);
    assert.equal(response.status, 400);
  }

  for (const query of [
    "status=Aberto&status=Fechado",
    "priority=Alta&priority=Baixa",
    "search=ana&search=carlos"
  ]) {
    const { response } = await request("/api/tickets?" + query);
    assert.equal(response.status, 400);
  }
});

test("trata caracteres curinga da busca como texto literal", async () => {
  await post({
    title: "Erro 100%_CPU",
    description: "Uso elevado do processador.",
    requester: "Equipe de TI",
    category: "Hardware",
    priority: "Alta"
  });
  const { response, data } = await request("/api/tickets?search=100%25_CPU");
  assert.equal(response.status, 200);
  assert.equal(data.length, 1);
  assert.equal(data[0].title, "Erro 100%_CPU");
});

test("consulta chamado, atualiza campos e rejeita atualizações inválidas", async () => {
  const found = await request(`/api/tickets/${firstTicketId}`);
  assert.equal(found.response.status, 200);

  const updated = await request(`/api/tickets/${firstTicketId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "Em andamento" })
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.data.status, "Em andamento");

  const nullUpdate = await request(`/api/tickets/${firstTicketId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: null })
  });
  assert.equal(nullUpdate.response.status, 400);

  const invalidStatus = await request(`/api/tickets/${firstTicketId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "Concluído" })
  });
  assert.equal(invalidStatus.response.status, 400);

  const emptyUpdate = await request(`/api/tickets/${firstTicketId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({})
  });
  assert.equal(emptyUpdate.response.status, 400);
});

test("rejeita IDs inválidos e diferencia recurso inexistente", async () => {
  const invalidId = await request("/api/tickets/abc");
  assert.equal(invalidId.response.status, 400);

  const zeroId = await request("/api/tickets/0");
  assert.equal(zeroId.response.status, 400);

  const missing = await request("/api/tickets/999999");
  assert.equal(missing.response.status, 404);
});

test("rejeita identificadores maiores que o limite inteiro seguro", async () => {
  const { response } = await request("/api/tickets/9007199254740992");
  assert.equal(response.status, 400);
});

test("retorna indicadores coerentes por status e prioridade", async () => {
  const { response, data } = await request("/api/tickets/stats");
  assert.equal(response.status, 200);
  assert.equal(data.total, 3);
  assert.equal(data.byStatus.find(row => row.status === "Em andamento").total, 1);
  assert.equal(data.byStatus.find(row => row.status === "Aberto").total, 2);
  assert.equal(data.byPriority.find(row => row.priority === "Urgente").total, 1);
});

test("aplica CORS somente às origens autorizadas", async () => {
  const allowed = await request("/", { headers: { Origin: "http://localhost:5173" } });
  assert.equal(allowed.response.status, 200);
  assert.equal(allowed.response.headers.get("access-control-allow-origin"), "http://localhost:5173");

  const rejected = await request("/", { headers: { Origin: "https://site-nao-autorizado.example" } });
  assert.equal(rejected.response.status, 403);
});

test("aplica cabeçalhos de cache e segurança também em respostas de erro", async () => {
  const { response } = await request("/rota-que-nao-existe");
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
});

test("trata JSON inválido, payload excessivo e rotas inexistentes", async () => {
  const invalidJson = await request("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"title":'
  });
  assert.equal(invalidJson.response.status, 400);

  const oversized = await request("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description: "x".repeat(21 * 1024) })
  });
  assert.equal(oversized.response.status, 413);

  const missingRoute = await request("/rota-inexistente");
  assert.equal(missingRoute.response.status, 404);
});

test("seed adiciona dados de demonstração sem apagar ou duplicar registros", async () => {
  const seedPath = path.join(__dirname, "../src/seed.js");
  execFileSync(process.execPath, [seedPath], { env: process.env, encoding: "utf8" });
  execFileSync(process.execPath, [seedPath], { env: process.env, encoding: "utf8" });
  const { response, data } = await request("/api/tickets");
  assert.equal(response.status, 200);
  assert.equal(data.length, 6);
  assert.ok(data.some(ticket => ticket.id === firstTicketId));
});

test("exclui chamado existente e retorna 404 ao excluir novamente", async () => {
  const deleted = await request(`/api/tickets/${firstTicketId}`, { method: "DELETE" });
  assert.equal(deleted.response.status, 204);

  const missing = await request(`/api/tickets/${firstTicketId}`, { method: "DELETE" });
  assert.equal(missing.response.status, 404);
});
