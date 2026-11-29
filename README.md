# Help Desk API

Aplicação full-stack para abertura, acompanhamento e gerenciamento de chamados de suporte técnico. O projeto demonstra integração entre uma API REST, persistência relacional em SQLite e uma interface React.

## Tecnologias

- **Backend:** Node.js 20, Express 4 e SQLite
- **Frontend:** React 18 e Vite 5
- **Qualidade:** testes automatizados com Node.js Test Runner e integração contínua com GitHub Actions
- **Ambiente:** Docker Compose

## Funcionalidades

- Criar, listar, consultar, atualizar e excluir chamados (CRUD)
- Filtrar chamados por status, prioridade e texto
- Dashboard com totais por status e prioridade
- Validação de campos, limites de tamanho e valores permitidos
- Respostas HTTP consistentes para entradas inválidas e recursos inexistentes
- Persistência local em SQLite
- Interface responsiva com estados de carregamento, sucesso e erro

## Estrutura

```text
backend/
  src/
    controllers/ticketController.js
    routes/ticketRoutes.js
    database.js
    server.js
    seed.js
  tests/
    tickets.test.js
frontend/
  src/
    App.jsx
    main.jsx
    styles.css
  vite.config.js
docker-compose.yml
```

## Executar com Docker

Requer Docker Desktop com Docker Compose.

```bash
docker compose up --build
```

- Interface: http://localhost:5173
- API: http://localhost:3000
- Verificação da API: http://localhost:3000/

O banco SQLite fica em um volume Docker persistente. Para encerrar, use `docker compose down`. Para apagar também os dados persistidos, use `docker compose down -v` (isso remove o volume do banco).

## Executar localmente

Requer Node.js 20 ou superior.

Terminal 1 — backend:

```bash
cd backend
npm install
npm run seed
npm start
```

Terminal 2 — frontend:

```bash
cd frontend
npm install
npm run dev
```

O Vite encaminha as requisições de `/api` para `http://localhost:3000`. Para outro endereço, configure `VITE_API_PROXY_TARGET` no ambiente do frontend. A API aceita a origem definida em `FRONTEND_ORIGIN` (ou `http://localhost:5173` por padrão).

## Testes

```bash
cd backend
npm install
npm test
```

Os testes usam um banco SQLite temporário e isolado, sem alterar os dados locais do projeto.

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/tickets` | Lista chamados; aceita `status`, `priority` e `search` |
| GET | `/api/tickets/stats` | Retorna indicadores |
| GET | `/api/tickets/:id` | Consulta um chamado |
| POST | `/api/tickets` | Cria um chamado |
| PUT | `/api/tickets/:id` | Atualiza os campos enviados |
| DELETE | `/api/tickets/:id` | Exclui um chamado |

### Exemplo de criação

```json
{
  "title": "Computador não liga",
  "description": "O equipamento não apresenta sinal de energia.",
  "requester": "Ana Souza",
  "category": "Hardware",
  "priority": "Urgente"
}
```

Prioridades aceitas: `Baixa`, `Média`, `Alta` e `Urgente`.

Status aceitos: `Aberto`, `Em andamento`, `Resolvido` e `Fechado`.

## Observações

Os registros inseridos pelo comando `npm run seed` são dados fictícios para demonstração. O projeto é educacional e não implementa autenticação ou controle de acesso para uso em produção.

## Autor

**Luis Fillipe Backer Faria**  
GitHub: https://github.com/lfillipebf-ai
