# Help Desk API

Aplicação full-stack para abertura, acompanhamento e gerenciamento de chamados de suporte técnico. O projeto demonstra integração entre uma API REST, persistência relacional em SQLite e uma interface React.

## Tecnologias

- **Backend:** Node.js 24+, Express 4 e SQLite
- **Frontend:** React 18 e Vite 7
- **Testes:** Node.js Test Runner e testes de integração HTTP
- **Qualidade:** GitHub Actions e auditoria de dependências com npm audit
- **Ambiente local:** Docker Compose

## Funcionalidades

- CRUD completo de chamados
- Filtros combináveis por status, prioridade e texto
- Dashboard com totais por status e prioridade
- Validação de campos, tipos, limites e valores permitidos
- Consultas SQL parametrizadas
- Respostas HTTP para entradas inválidas, recursos inexistentes e payloads excessivos
- CORS configurável e cabeçalhos básicos de segurança
- Persistência em SQLite, inclusive após reinicialização do container
- Interface responsiva com feedback de carregamento, sucesso e erro
- Dados de demonstração inseridos sem apagar chamados existentes

## Estrutura

```text
.github/
  workflows/ci.yml
  dependabot.yml
docs/
  openapi.yaml
backend/
  src/
    controllers/ticketController.js
    routes/ticketRoutes.js
    database.js
    server.js
    seed.js
  tests/tickets.test.js
  .env.example
  package.json
frontend/
  src/
    App.jsx
    main.jsx
    styles.css
  .env.example
  index.html
  vite.config.js
  package.json
docker-compose.yml
```

## Executar com Docker

Requer Docker Desktop com Docker Compose.

```bash
docker compose up
```

- Interface: http://localhost:5173
- API: http://localhost:3000
- Verificação da API: http://localhost:3000/

Na primeira inicialização, o backend cria o banco e adiciona quatro chamados fictícios. O volume `helpdesk_data` preserva os registros quando os containers são reiniciados.

Para encerrar sem apagar os dados:

```bash
docker compose down
```

Para apagar também o banco e os registros persistidos:

```bash
docker compose down -v
```

## Executar localmente

Requer Node.js 24 ou superior.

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

Acesse http://localhost:5173. O Vite encaminha as requisições de `/api` para `http://localhost:3000`.

## Configuração por ambiente

Copie os arquivos de exemplo se precisar personalizar a configuração:

- Backend: `backend/.env.example`
- Frontend: `frontend/.env.example`

Variáveis do backend:

| Variável | Padrão | Finalidade |
|---|---|---|
| `PORT` | `3000` | Porta HTTP da API |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Origens CORS permitidas, separadas por vírgula |
| `HELP_DESK_DB_PATH` | `backend/data/helpdesk.db` | Caminho do arquivo SQLite |

Variáveis do frontend:

| Variável | Padrão | Finalidade |
|---|---|---|
| `VITE_API_URL` | `/api/tickets` | URL base da API usada pelo navegador |
| `VITE_API_PROXY_TARGET` | `http://localhost:3000` | Destino do proxy do Vite durante desenvolvimento |

Variáveis prefixadas com `VITE_` são incorporadas ao bundle do navegador e não devem conter segredos.

## Testes e qualidade

Na pasta `backend`:

```bash
npm install
npm test
```

A suíte usa um banco SQLite temporário e isolado. Ela verifica CRUD, filtros combinados, busca literal (incluindo caracteres curinga), limites e tipos dos campos, IDs fora do intervalo seguro, indicadores, CORS, cabeçalhos de segurança, JSON inválido, payload excessivo, rotas inexistentes e execução repetida do script de dados de demonstração.

A integração contínua executa:

1. Instalação das dependências em Node.js 24.
2. Auditoria de vulnerabilidades com `npm audit` no backend e no frontend.
3. Testes automatizados do backend.
4. Build de produção do frontend.
5. Inicialização dos containers com Docker Compose e verificação das rotas.
6. Reinicialização do backend para confirmar a persistência dos registros no SQLite.

O Dependabot verifica semanalmente atualizações das dependências npm. Atualizações major são revisadas manualmente para evitar incompatibilidades introduzidas por atualizações isoladas.

## Contrato da API

A especificação OpenAPI 3.1 está disponível em [`docs/openapi.yaml`](docs/openapi.yaml). Ela documenta parâmetros, exemplos, esquemas de resposta e códigos HTTP de todos os endpoints.

## Endpoints

| Método | Rota | Descrição |
|---|---|---|
| GET | `/` | Estado da API |
| GET | `/api/tickets` | Lista chamados; aceita `status`, `priority` e `search` |
| GET | `/api/tickets/stats` | Indicadores por status e prioridade |
| GET | `/api/tickets/:id` | Consulta um chamado |
| POST | `/api/tickets` | Cria um chamado |
| PUT | `/api/tickets/:id` | Atualiza parcialmente os campos enviados; os demais são preservados |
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

## Limitações conhecidas

Este é um projeto educacional de portfólio. Não implementa autenticação, autorização por usuário, histórico de alterações, notificações ou controles operacionais necessários para produção. Não armazene informações reais ou sensíveis de usuários neste ambiente demonstrativo.

## Autor

**Luis Fillipe Backer Faria**  
GitHub: https://github.com/lfillipebf-ai
