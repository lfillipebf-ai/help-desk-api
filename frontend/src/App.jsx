import { useCallback, useEffect, useRef, useState } from "react";

const API = import.meta.env.VITE_API_URL || "/api/tickets";
const statuses = ["Aberto", "Em andamento", "Resolvido", "Fechado"];
const priorities = ["Baixa", "Média", "Alta", "Urgente"];
const emptyForm = { title: "", description: "", requester: "", category: "Outros", priority: "Média" };

async function readResponse(response) {
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || "Não foi possível concluir a operação.");
  }
  return data;
}

function App() {
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState({ total: 0, byStatus: [], byPriority: [] });
  const [filters, setFilters] = useState({ search: "", status: "", priority: "" });
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyTicketIds, setBusyTicketIds] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams(
        Object.entries(filters).filter(([, value]) => value.trim())
      );
      const [ticketsResponse, statsResponse] = await Promise.all([
        fetch(`${API}?${query}`),
        fetch(`${API}/stats`)
      ]);
      const [ticketData, statsData] = await Promise.all([
        readResponse(ticketsResponse),
        readResponse(statsResponse)
      ]);
      if (requestId !== requestSequence.current) return;
      setTickets(ticketData);
      setStats(statsData);
    } catch (requestError) {
      if (requestId === requestSequence.current) {
        setError(requestError.message || "Não foi possível carregar os chamados.");
      }
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = window.setTimeout(load, filters.search ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [load, filters.search]);

  async function createTicket(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await readResponse(await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      }));
      setForm(emptyForm);
      setNotice("Chamado criado com sucesso.");
      await load();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível criar o chamado.");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id, status) {
    setBusyTicketIds(current => [...current, id]);
    setError("");
    setNotice("");
    try {
      await readResponse(await fetch(`${API}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      }));
      setNotice("Status atualizado.");
      await load();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível atualizar o chamado.");
    } finally {
      setBusyTicketIds(current => current.filter(ticketId => ticketId !== id));
    }
  }

  async function removeTicket(id) {
    if (!window.confirm("Excluir este chamado? Esta ação não pode ser desfeita.")) return;
    setBusyTicketIds(current => [...current, id]);
    setError("");
    setNotice("");
    try {
      await readResponse(await fetch(`${API}/${id}`, { method: "DELETE" }));
      setNotice("Chamado excluído.");
      await load();
    } catch (requestError) {
      setError(requestError.message || "Não foi possível excluir o chamado.");
    } finally {
      setBusyTicketIds(current => current.filter(ticketId => ticketId !== id));
    }
  }

  return (
    <main className="container">
      <header>
        <div>
          <p className="eyebrow">PORTFÓLIO • SISTEMA DE TI</p>
          <h1>Help Desk</h1>
          <p className="subtitle">Central de chamados para acompanhar solicitações de suporte.</p>
        </div>
        <div className="total" aria-label={`${stats.total} chamados no total`}>
          <strong>{stats.total}</strong><span>chamados</span>
        </div>
      </header>

      {error && <div className="feedback error" role="alert">{error}</div>}
      {notice && <div className="feedback success" role="status">{notice}</div>}

      <section className="cards" aria-label="Indicadores por status">
        {statuses.map(status => (
          <div className="card" key={status}>
            <span>{status}</span>
            <strong>{stats.byStatus.find(item => item.status === status)?.total || 0}</strong>
          </div>
        ))}
      </section>

      <section className="cards priority-cards" aria-label="Indicadores por prioridade">
        {priorities.map(priority => (
          <div className="card" key={priority}>
            <span>Prioridade {priority.toLowerCase()}</span>
            <strong>{stats.byPriority.find(item => item.priority === priority)?.total || 0}</strong>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2>Novo chamado</h2>
        <form onSubmit={createTicket} className="form">
          <input aria-label="Título" maxLength="120" required placeholder="Título" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} />
          <input aria-label="Solicitante" maxLength="120" required placeholder="Solicitante" value={form.requester} onChange={event => setForm({ ...form, requester: event.target.value })} />
          <input aria-label="Categoria" maxLength="80" required placeholder="Categoria" value={form.category} onChange={event => setForm({ ...form, category: event.target.value })} />
          <select aria-label="Prioridade" value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value })}>
            {priorities.map(priority => <option key={priority}>{priority}</option>)}
          </select>
          <textarea aria-label="Descrição" maxLength="2000" required placeholder="Descrição do problema" value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} />
          <button type="submit" disabled={saving}>{saving ? "Salvando..." : "Abrir chamado"}</button>
        </form>
      </section>

      <section className="panel">
        <div className="toolbar">
          <h2>Chamados</h2>
          <input aria-label="Buscar chamados" maxLength="100" placeholder="Buscar..." value={filters.search} onChange={event => setFilters({ ...filters, search: event.target.value })} />
          <select aria-label="Filtrar por status" value={filters.status} onChange={event => setFilters({ ...filters, status: event.target.value })}>
            <option value="">Todos os status</option>
            {statuses.map(status => <option key={status}>{status}</option>)}
          </select>
          <select aria-label="Filtrar por prioridade" value={filters.priority} onChange={event => setFilters({ ...filters, priority: event.target.value })}>
            <option value="">Todas prioridades</option>
            {priorities.map(priority => <option key={priority}>{priority}</option>)}
          </select>
          <button className="secondary" type="button" onClick={load} disabled={loading}>Atualizar</button>
        </div>
        {loading ? <p className="empty" role="status">Carregando chamados...</p> :
          tickets.length === 0 ? <p className="empty">Nenhum chamado encontrado.</p> : (
            <div className="tickets">
              {tickets.map(ticket => {
                const busy = busyTicketIds.includes(ticket.id);
                return (
                  <article className="ticket" key={ticket.id}>
                    <div className="ticket-main">
                      <div className="ticket-top"><span>#{ticket.id}</span><b>{ticket.priority}</b></div>
                      <h3>{ticket.title}</h3>
                      <p>{ticket.description}</p>
                      <small>{ticket.requester} • {ticket.category}</small>
                    </div>
                    <div className="ticket-actions">
                      <label>
                        <span className="sr-only">Status do chamado {ticket.id}</span>
                        <select value={ticket.status} disabled={busy} onChange={event => updateStatus(ticket.id, event.target.value)}>
                          {statuses.map(status => <option key={status}>{status}</option>)}
                        </select>
                      </label>
                      <button className="danger" type="button" disabled={busy} onClick={() => removeTicket(ticket.id)}>
                        {busy ? "Aguarde..." : "Excluir"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
      </section>
      <footer>Projeto de portfólio • Luis Fillipe Backer Faria</footer>
    </main>
  );
}

export default App;
