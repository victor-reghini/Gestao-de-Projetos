<!-- RTK_TOKEN_SAVER_START -->
# Antigravity & Gemini Project Context & Rules - Gestão de Projetos

## 1. RTK (Rust Token Killer) Optimization Rule
Prefix every shell/terminal execution command with `rtk`:
- `rtk git status`, `rtk git diff -U1`, `rtk git log -n 5`
- `rtk npm test`, `rtk npm run build`, `rtk vitest run`
- `rtk ls src/`, `rtk tree -L 2`, `rtk rg "pattern"`

Keep the prefix inside chains: `rtk git add . && rtk git commit -m "msg"`.
Commands RTK has no filter for run as-is, so the prefix is always safe.

### Output & Token Optimization
Command output is condensed to save 60-90% LLM context window tokens while preserving every critical signal, error, and exit code.
- `rtk gain` / `rtk gain --history` - View token savings scoreboard.
- `rtk proxy <cmd>` - Run a command unfiltered if raw output is strictly needed.
- `RTK_DISABLED=1 <cmd>` - Skip RTK for one command.

## 2. Headroom Context Compression
- Utilize Headroom context compression and Compress-Cache-Retrieve (CCR) for heavy JSON structures, file reads, and tool payloads to minimize prompt tokens.

## 3. Output & Generation Token Saver Rule (Ponytail Mode: FULL)
- **YAGNI & Shortest Diff:** Only write code that must exist. Reach for standard library before custom code or new dependencies. Shortest working diff wins.
- **Terse Responses:** Code first. At most 3 short lines of explanation: what was skipped, when to add it. No essays, no unsolicited design tours, no feature walkthroughs.
- **Terse Directives:** Eliminate pleasantries, greetings, and conversational filler. Provide direct answers and actionable code. Avoid reprinting unchanged code blocks.
- **Context Optimization:** Single-line compact diffs (`rtk git diff -U1`). Inspect AST outlines (`/rtk-outline`) before reading entire files.

## 4. Git Branch & Activity Workflow Rule (Comando: "Nova atividade")
- **Isolamento de Branches:** NUNCA comitar ou fazer push diretamente na branch `main`. Todas as novas alterações devem ser organizadas em branches dedicadas (`feature/*`, `fix/*`, `task/*`).
- **Gatilho de Nova Atividade:** Sempre que o usuário iniciar uma nova tarefa ou enviar o comando `Nova atividade` (ex.: "Nova atividade", "Nova atividade: <nome>", `/nova-atividade`):
  1. Identificar ou derivar o nome descritivo da branch (`feature/<slug>` ou `task/<slug>`).
  2. Executar imediatamente: `rtk git checkout -b <nome-da-branch>`.
  3. Confirmar a mudança de branch antes de implementar qualquer código ou editar arquivos.
  4. Realizar commits e pushes exclusivamente na branch de trabalho criada.
<!-- RTK_TOKEN_SAVER_END -->

---

# 🚀 Contexto Completo da Aplicação (Gestão de Projetos)

## 📌 Visão Geral da Arquitetura
Hub de desenvolvimento ágil para centralizar projetos, ideias, quadros Kanban, documentação Markdown/Mermaid, painel financeiro e API REST v1.
- **Frontend:** React 18, Vite, TypeScript, CSS próprio orientado a *tokens* (`src/index.css`: tema escuro em `:root`, claro em `[data-theme="light"]`; sem hexadecimal/`rgba()` fixos fora dos blocos de tokens, o teste `theme.test.ts` falha se houver).
- **Backend serverless:** Netlify Function `netlify/functions/api.ts` → `src/services/server/apiHandler.ts` (o proxy do Vite expõe o mesmo `/api/v1/...` em desenvolvimento).
- **Banco:** **Neon (PostgreSQL)** via `pg` (`src/services/server/cloudSqlDb.ts`; o nome do arquivo e dos `cloudsql*` é histórico, hoje tudo fala com o Neon). O schema é criado/atualizado sozinho (`ensureSchema` e funções `ensure*Schema`) e está espelhado em `scripts/neon_schema.sql` (`npm run db:schema`).
- **Cache local:** `localStorage` criptografado (`storageCrypto.ts`) para abrir instantâneo, com fila offline (`gestao_offline_sync_queue`) e sincronização entre abas via `BroadcastChannel` (`realtimeSyncService.ts`). Não há Realtime Database nem WebSocket.
- **Firebase:** apenas **Authentication** (e-mail/senha, Google) e **Storage** (avatares, prints de bugs, anexos). Veja `FIREBASE_RULES.md` e `storage.rules`.
- **Modo demonstração:** sem login, tudo fica local no navegador (a API recusa gravações sem identidade); precisa continuar funcionando.

## 🔐 Identidade e segredos
- A API só confia em **ID token do Firebase verificado no servidor** (`X-Firebase-Token`, exige `FIREBASE_PROJECT_ID`) ou em **token de API do usuário** (`Authorization: Bearer gp_…` / `X-Api-Token`). `X-User-Id`, `userId` na URL e `requestingUserId` no corpo são ignorados (`src/services/server/access.ts`).
- Rotas financeiras (`/api/v1/integrations/*`, `/api/v1/ledger/*`) aceitam **só login Firebase** (`requester.via === 'firebase'`): token de API não vale, é para automação.
- Tokens de integrações (Stripe, Hostinger, Netlify) ficam **cifrados** (AES-256-GCM, `secretBox.ts`) em `integration_credential`; a chave vem de `INTEGRATIONS_SECRET` (ou, sem ela, é derivada de `DATABASE_URL`). O segredo nunca volta ao navegador nem aparece em mensagem de erro. Use tokens somente leitura.
- Nunca commitar chaves: o GitHub bloqueia o push (push protection). Em testes, monte chaves falsas em tempo de execução (veja `fakeKey` em `src/test/integrations*.test.ts`).
- Variáveis (Netlify → Environment variables; modelo em `.env.example`): `DATABASE_URL` (e `DATABASE_URL_UNPOOLED`), `FIREBASE_PROJECT_ID`, `INTEGRATIONS_SECRET`, `VITE_FIREBASE_*`.

---

## 🗂️ Mapa de Arquivos & Estrutura Chave
```
├── netlify/functions/api.ts       # Entrada da API (delegando ao apiHandler)
├── scripts/                       # neon_schema.sql (schema) e apply-schema.mjs (aplica no Neon)
├── src/
│   ├── types/                     # index.ts (domínio), integrations.ts, ledger.ts
│   ├── data/                      # projectCatalog.ts (importação do GitHub), integrationProviders.ts
│   ├── utils/                     # dashboardMetrics.ts, ledger.ts, color.ts (tema), taskUtils.ts, portfolioUtils.ts...
│   ├── services/
│   │   ├── dbService.ts           # Camada unificada de dados (local + servidor)
│   │   ├── cloudSqlService.ts     # Cliente HTTP da API (/api/v1/cloudsql/*, cabeçalhos de identidade)
│   │   ├── integrationService.ts, ledgerService.ts, appearanceService.ts, realtimeSyncService.ts, firebase.ts
│   │   └── server/                # apiHandler.ts, access.ts (identidade/permissões), cloudSqlDb.ts (SQL), secretBox.ts,
│   │                              # integrations/ (stripe.ts, hostinger.ts, netlify.ts, http.ts)
│   ├── components/                # kanban/, charts/ (Donut, BarList, ColumnChart...), profile/ (Aparência, Integrações), layout/, sync/
│   └── pages/                     # dashboard/ (DashboardPage, FinanceLive, LedgerPanel), portfolio/, activities/, projects/, ideas/, public/, auth/, admin/
```

---

## 📋 Entidades de Domínio (`src/types/index.ts`)
- **Project:** `id`, `name`, `slug`, `description`, `visibility` (`PRIVATE` | `SHARED` | `PUBLIC`), `status`, `ownerId`, `repository`, `members`, `technologies`, `techProfile` (ficha técnica: hospedagem, itens de infra com custo e certeza).
- **Task:** `projectId`, `columnId`, `title`, `description`, `priority`, `position`, `dueDate`, `assigneeId`, `concluded`, `concludedAt` (hora do servidor, ver abaixo), `resolutionNote`, `attachments`, `archived`.
- **ProjectColumn**, **Idea**, **ProjectDocument** (Markdown + Mermaid), **Suggestion / BugReport**.
- **LedgerEntry** (`types/ledger.ts`): lançamento manual de custo ou receita (mensal, anual ou avulso).
- **Integrações** (`types/integrations.ts`): resumo de Stripe, Hostinger e Netlify.

---

## 📐 Regras que não podem quebrar
1. **Colunas por projeto:** cada coluna pertence a um projeto; de-duplicar sempre pela chave composta `${projectId}:${key || slugify(name)}`; excluir com escopo duplo (`id` e `project_id`); realocar ou apagar as tarefas antes de remover a coluna (FK `task_column_id_fkey`). IDs: `col_${projectId}_${key}`.
2. **Servidor é a verdade:** com o banco respondendo, a lista dele é autoritativa (não mesclar com `localStorage` antigo, para não ressuscitar itens apagados).
3. **`persistTask`:** valida que `columnId` existe no projeto da tarefa; senão usa uma coluna válida do projeto ou cria uma.
4. **Data de conclusão:** `concluded_at` é definida **pelo servidor** ao concluir (`COALESCE` mantém a primeira), limpa ao reabrir; datas inválidas ou futuras viram "agora". O cliente nunca a escolhe.
5. **Dono vem do token**, nunca do corpo da requisição. Editar/excluir o que é de outra pessoa responde 404/403.
6. **Textos sensíveis** (`:::sensivel … :::` e `[[sensivel: …]]`) são removidos pela API para quem não é dono/membro. Anexos e ficha técnica também só saem para dono/membros.
7. **Moedas** nunca são somadas entre si (dashboard e registro manual).
8. **Cadastro de usuário:** gravar projeto/atividade/ideia usa `ensureUserRow` (`ON CONFLICT DO NOTHING`); só `syncUserToCloudSql` altera nome, e-mail ou foto.

---

## 🌐 API REST v1 (`/api/v1`, rate limit 60 req/min por IP, JSON)
**Pública** (projetos não privados): `GET /projects/:slug`, `GET|POST /projects/:slug/suggestions`, `GET|POST /projects/:slug/bugs`, `GET /projects/:slug/docs`, `GET /users/:id/public`.
**Com identidade verificada:**
- `GET|POST|PUT|PATCH /tasks…` (atividades via token de API; `PUT /tasks/:id` com `{"concluded":true,"resolutionNote":"…"}` conclui), `GET|POST /user/api-token`.
- `/cloudsql/*` (nome histórico; é o Neon): `status`, `fetch-all`, `sync-all`, `sync-task|column|project|idea|document|suggestion|bug|user`, `delete-task|column|project`, `system-settings`.
- `/integrations` (`GET`), `/integrations/save`, `/integrations/remove`, `/integrations/data` — só login Firebase.
- `/ledger` (`GET`, `POST`), `/ledger/:id` (`PUT`, `DELETE`) — só login Firebase.
Detalhes e tabela de permissões no `README.md`.

---

## 🛡️ Firebase
Regras do Storage em `storage.rules` (publicar: `npx firebase-tools@13 deploy --only storage`), emuladores e passo a passo em `FIREBASE_RULES.md`. Não use Realtime Database: se existir no console, deixe `".read": false, ".write": false`.

---

## 🔧 Comandos
- **Testes:** `rtk npm test` (`vitest run`, mais de 380 testes; os que usam Postgres real ficam pulados sem `ALLOW_LIVE_DB_TESTS=true DATABASE_URL=… npx vitest run src/test/db-identity.live.test.ts`).
- **Tipos + build:** `rtk npx tsc -b` e `rtk npm run build` (`tsc -b && vite build`).
- **Dev:** `rtk npm run dev` (porta 3000, proxy da API incluso). **Schema no Neon:** `npm run db:schema`.
- **Fallback de upload:** se o Firebase Storage falhar (`storage/unknown`), avatares e prints caem para Data URL.
- `GEMINI.md` é um link simbólico para este arquivo (lido por outra ferramenta): edite só o `AGENTS.md`.
