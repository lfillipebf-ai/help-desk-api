const { all, get, run } = require("../database");

const validStatuses = ["Aberto", "Em andamento", "Resolvido", "Fechado"];
const validPriorities = ["Baixa", "Média", "Alta", "Urgente"];
const textLimits = { title: 120, description: 2000, requester: 120, category: 80 };
const createFields = ["title", "description", "requester", "category", "priority"];
const updateFields = [...createFields, "status"];

function isPositiveId(value) {
  return /^\d+$/.test(String(value)) && Number(value) > 0 && Number.isSafeInteger(Number(value));
}

function isObjectBody(body) {
  return body !== null && typeof body === "object" && !Array.isArray(body);
}

function findUnknownField(body, allowedFields) {
  return Object.keys(body).find(field => !allowedFields.includes(field));
}

function validateTextFields(values, requiredFields = []) {
  for (const field of requiredFields) {
    if (typeof values[field] !== "string" || !values[field].trim()) {
      return `${field} é obrigatório.`;
    }
  }

  for (const [field, limit] of Object.entries(textLimits)) {
    if (values[field] !== undefined) {
      if (typeof values[field] !== "string" || !values[field].trim()) {
        return `${field} deve ser um texto não vazio.`;
      }
      if (values[field].trim().length > limit) {
        return `${field} deve ter no máximo ${limit} caracteres.`;
      }
    }
  }
  return null;
}

async function listTickets(req, res) {
  try {
    const { status, priority, search } = req.query;

    if (status !== undefined && (typeof status !== "string" || !validStatuses.includes(status))) {
      return res.status(400).json({ error: "Status inválido." });
    }
    if (priority !== undefined && (typeof priority !== "string" || !validPriorities.includes(priority))) {
      return res.status(400).json({ error: "Prioridade inválida." });
    }
    if (search !== undefined && typeof search !== "string") {
      return res.status(400).json({ error: "O parâmetro de busca deve ser um texto." });
    }
    const normalizedSearch = (search || "").trim();
    if (normalizedSearch.length > 100) {
      return res.status(400).json({ error: "A busca deve ter no máximo 100 caracteres." });
    }

    const conditions = [];
    const params = [];
    if (status) { conditions.push("status = ?"); params.push(status); }
    if (priority) { conditions.push("priority = ?"); params.push(priority); }
    if (normalizedSearch) {
      conditions.push("(title LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\' OR requester LIKE ? ESCAPE '\\')");
      const term = "%" + normalizedSearch.replace(/[\\%_]/g, "\\$&") + "%";
      params.push(term, term, term);
    }

    const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";
    const tickets = await all(`SELECT * FROM tickets ${where} ORDER BY datetime(created_at) DESC, id DESC`, params);
    return res.json(tickets);
  } catch (error) {
    console.error("Erro ao listar chamados:", error);
    return res.status(500).json({ error: "Erro ao listar chamados." });
  }
}

async function getTicket(req, res) {
  if (!isPositiveId(req.params.id)) {
    return res.status(400).json({ error: "ID do chamado inválido." });
  }
  try {
    const ticket = await get("SELECT * FROM tickets WHERE id = ?", [Number(req.params.id)]);
    if (!ticket) return res.status(404).json({ error: "Chamado não encontrado." });
    return res.json(ticket);
  } catch (error) {
    console.error("Erro ao buscar chamado:", error);
    return res.status(500).json({ error: "Erro ao buscar chamado." });
  }
}

async function createTicket(req, res) {
  if (!isObjectBody(req.body)) {
    return res.status(400).json({ error: "O corpo da requisição deve ser um objeto JSON." });
  }
  const unknownField = findUnknownField(req.body, createFields);
  if (unknownField) {
    return res.status(400).json({ error: `Campo não permitido: ${unknownField}.` });
  }

  const values = {
    title: req.body.title,
    description: req.body.description,
    requester: req.body.requester,
    category: req.body.category === undefined ? "Outros" : req.body.category,
    priority: req.body.priority === undefined ? "Média" : req.body.priority
  };
  const validationError = validateTextFields(values, ["title", "description", "requester", "category"]);
  if (validationError) return res.status(400).json({ error: validationError });
  if (typeof values.priority !== "string" || !validPriorities.includes(values.priority)) {
    return res.status(400).json({ error: "Prioridade inválida." });
  }

  try {
    const result = await run(
      "INSERT INTO tickets (title, description, requester, category, priority) VALUES (?, ?, ?, ?, ?)",
      [values.title.trim(), values.description.trim(), values.requester.trim(), values.category.trim(), values.priority]
    );
    const ticket = await get("SELECT * FROM tickets WHERE id = ?", [result.id]);
    return res.status(201).json(ticket);
  } catch (error) {
    console.error("Erro ao criar chamado:", error);
    return res.status(500).json({ error: "Erro ao criar chamado." });
  }
}

async function updateTicket(req, res) {
  if (!isPositiveId(req.params.id)) {
    return res.status(400).json({ error: "ID do chamado inválido." });
  }
  if (!isObjectBody(req.body) || Object.keys(req.body).length === 0) {
    return res.status(400).json({ error: "Informe ao menos um campo para atualizar." });
  }
  const unknownField = findUnknownField(req.body, updateFields);
  if (unknownField) {
    return res.status(400).json({ error: `Campo não permitido: ${unknownField}.` });
  }

  try {
    const current = await get("SELECT * FROM tickets WHERE id = ?", [Number(req.params.id)]);
    if (!current) return res.status(404).json({ error: "Chamado não encontrado." });

    const values = {};
    for (const field of updateFields) {
      values[field] = Object.prototype.hasOwnProperty.call(req.body, field)
        ? req.body[field]
        : current[field];
    }

    const validationError = validateTextFields(values, ["title", "description", "requester", "category"]);
    if (validationError) return res.status(400).json({ error: validationError });
    if (typeof values.status !== "string" || !validStatuses.includes(values.status)) {
      return res.status(400).json({ error: "Status inválido." });
    }
    if (typeof values.priority !== "string" || !validPriorities.includes(values.priority)) {
      return res.status(400).json({ error: "Prioridade inválida." });
    }

    const updateResult = await run(
      `UPDATE tickets
       SET title=?, description=?, requester=?, category=?, priority=?, status=?, updated_at=CURRENT_TIMESTAMP
       WHERE id=?`,
      [values.title.trim(), values.description.trim(), values.requester.trim(), values.category.trim(),
        values.priority, values.status, Number(req.params.id)]
    );
    if (!updateResult.changes) return res.status(404).json({ error: "Chamado não encontrado." });
    const updatedTicket = await get("SELECT * FROM tickets WHERE id = ?", [Number(req.params.id)]);
    if (!updatedTicket) return res.status(404).json({ error: "Chamado não encontrado." });
    return res.json(updatedTicket);
  } catch (error) {
    console.error("Erro ao atualizar chamado:", error);
    return res.status(500).json({ error: "Erro ao atualizar chamado." });
  }
}

async function deleteTicket(req, res) {
  if (!isPositiveId(req.params.id)) {
    return res.status(400).json({ error: "ID do chamado inválido." });
  }
  try {
    const result = await run("DELETE FROM tickets WHERE id = ?", [Number(req.params.id)]);
    if (!result.changes) return res.status(404).json({ error: "Chamado não encontrado." });
    return res.status(204).send();
  } catch (error) {
    console.error("Erro ao excluir chamado:", error);
    return res.status(500).json({ error: "Erro ao excluir chamado." });
  }
}

async function stats(req, res) {
  try {
    const rows = await all("SELECT status, COUNT(*) AS total FROM tickets GROUP BY status ORDER BY status");
    const priorityRows = await all("SELECT priority, COUNT(*) AS total FROM tickets GROUP BY priority ORDER BY priority");
    const total = await get("SELECT COUNT(*) AS total FROM tickets");
    return res.json({ total: total.total, byStatus: rows, byPriority: priorityRows });
  } catch (error) {
    console.error("Erro ao carregar indicadores:", error);
    return res.status(500).json({ error: "Erro ao carregar indicadores." });
  }
}

module.exports = { listTickets, getTicket, createTicket, updateTicket, deleteTicket, stats };

