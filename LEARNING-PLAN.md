# Agentflow_AI — Learning Roadmap

Rules of the road:
- One milestone at a time. Don't start the next until the **Gate** passes.
- Each milestone = **Learn** (concepts first) → **Build** (tasks) → **Done when** (proof it works) → **Gate** (quiz).
- To get quizzed: say `quiz M3`. To get a concept taught: say `teach me <concept>`. To get your code reviewed: `/mentor review <file>`.
- Tick boxes as you go. Gate answers go in chat; `notes/` only keeps a 2-line pass/deferred summary per milestone.

---

## Decisions (locked 2026-09-27)

- [x] **TypeScript** on client and server. Spec's `.js` file names become `.ts` / `.tsx`.
- [x] **Monorepo:** `client/` (Next.js) + `server/` (Express) in this repo. Spec's folder-structure section got mangled when pasted (line 130-137), so we define it ourselves in M1/M4.
- [x] **Docker** for local Postgres (was MongoDB) + Redis.
- [x] **Postgres + Prisma** instead of spec's MongoDB + Mongoose (data is relational; graph, snapshots, log metadata go in JSONB). No in-memory DB fallback.
- [x] **Bun workspaces** as package manager (changed from Yarn 2026-11-17). Only `bun.lock`, no yarn or npm lockfiles.
- [x] **v1 = Discord only.** Slack, Google Sheets, Gmail move to v2 (after M15).

---

## Big picture — read this first

What the app does, in one line: **prompt → graph → run graph step by step → show each step live → save everything.**

The "agents" in this spec are mostly **not** AI. Only workflow generation (and AI nodes inside a workflow) call an LLM. The rest are plain modules with clear jobs:

| "Agent" | What it really is |
|---|---|
| Planner | Sort the graph into run order (topological sort) + a confidence score |
| Execution | Look at the node type, call the right integration/LLM |
| Validation | Check the node's output has the required fields |
| Recovery | Look at an error, label it, decide: retry or give up |
| Monitoring | Write a log row + push an event to the browser |

This matters: you'll build the chain **by hand first** (M9), then learn LangGraph and port it (M10). That way you understand what LangGraph gives you instead of treating it as magic.

---

<details>
<summary><b><s>M0 — Foundations</s></b></summary>


**Learn**
- [x] HTTP: methods, status codes, headers, request/response body
- [x] REST: resources, URLs, which method for which action
- [x] JSON, async/await, Promises, try/catch with async
- [x] Environment variables and `.env` files (why secrets never go in git)
- [x] npm: `package.json`, scripts, dependencies vs devDependencies
- [x] Docker basics: image, container, `docker compose up`
- [x] TypeScript basics: types, `interface` vs `type`, unions, generics, `unknown`, `tsconfig.json`, running TS in Node (`tsx`)

**Build**
- [x] `docker-compose.yml` running MongoDB + Redis locally
- [ ] Root `.gitignore` (`node_modules`, `.env`, `dist`) + `.env.example` — moved to M1, before first `npm install` in server
- [x] `client/` and `server/` folders created

**Done when:** `docker compose up` runs both, you can connect with `mongosh` and `redis-cli ping` returns PONG.

**Gate:** What's the difference between 401 and 403? Why is PUT idempotent but POST isn't? What happens if you `await` inside a `forEach`?

</details>

---

<details>
<summary><b><s>M1 — Express server skeleton</s></b></summary>


**Learn**
- [x] Express: app, router, middleware chain, `next()`, error middleware (4 args)
- [x] Layered architecture: routes → controllers → services → models (spec line 52). Why controllers never touch the database.
- [x] helmet, cors, morgan, compression — what each one does
- [x] Validating env vars at startup (fail fast if `JWT_SECRET` missing)

**Build**
- [x] `server/src/config/env.ts` — load + validate env
- [x] `server/src/app.ts` with helmet, cors (only `CLIENT_URL`), morgan, compression, JSON body parser
- [x] Central error handler + one error class with `code` and `status`
- [x] `GET /api/health` → uptime, status, env name

**Done when:** `curl localhost:4000/api/health` returns JSON; unknown route returns clean 404 JSON; server refuses to boot with a missing required env var.

**Gate:** Order of middleware — why does the error handler go last? What does helmet actually set? What's the job of a controller vs a service?

</details>

---

<details>
<summary><b><s>M2 — Data model + Postgres + Prisma</s></b></summary>


**Learn**
- [x] SQL basics: tables, primary/foreign keys, `JOIN`, `GROUP BY`, constraints, indexes, transactions
- [x] `ON DELETE` options (CASCADE, SET NULL, RESTRICT); soft delete via status
- [x] JSONB: when a column should be JSON instead of its own table
- [x] Prisma: `schema.prisma`, models, relations, enums, `@unique`, `@@unique`, migrations, generated client, `select`/`omit`

**Build**
- [x] Finish ER diagram (in progress — see memory `agentflow-data-model`)
- [x] Swap `mongo:7` for `postgres:17` in `docker-compose.yaml`
- [x] `schema.prisma` for User first, first migration
- [x] Prisma client singleton in `config/db.ts`

**Done when:** a script creates a user, and the default query shape never returns the password hash.

**Gate:** When JSONB vs a separate table? What does a unique constraint protect you from that app code can't? What does a migration actually do to the database?

</details>

---

<details>
<summary><b><s>M3 — Authentication</s></b></summary>


**Learn**
- [x] Hashing vs encryption. Why bcrypt, what "cost 12" means, what a salt is
- [x] JWT: header/payload/signature, what's safe to put in the payload, expiry
- [x] Auth middleware: read `Authorization: Bearer`, verify, attach `req.user`
- [x] Role check middleware (admin vs operator)
- [x] express-validator, express-rate-limit
- [x] Testing APIs with Jest/Vitest + supertest

**Build**
- [x] `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- [x] `requireAuth`, `requireRole` middleware
- [x] Rate limit on auth routes
- [x] Tests: register, duplicate email, wrong password, `/me` with/without token

**Done when:** all auth tests pass; login with wrong password and wrong email return the SAME error message.

**Gate:** Why same error for wrong email vs wrong password? Can you "log out" a JWT server-side? Where should the client store the token and what's the risk of each option?

</details>

---

<details>
<summary><b><s>M4 — Next.js frontend skeleton</s></b></summary>


**Learn**
- [x] Next.js Pages Router: file-based routes, `_app.tsx`, dynamic routes `[id].tsx`
- [x] React 19 basics you need: state, effects, props, controlled forms
- [x] Tailwind: utility classes, dark mode
- [x] Zustand: store, selectors, `persist` middleware
- [x] Axios instance + interceptors (attach token, handle 401 globally)

**Build**
- [x] `lib/api.ts` (Axios + interceptors), `store/authStore.ts` (persisted)
- [x] `/login`, `/register` with validation, loading, error states
- [x] Route guard: protected pages redirect to `/login`
- [x] `/` redirects based on auth state
- [x] `AppShell` layout (sidebar + header)

**Done when:** register → land on dashboard → refresh page → still logged in → token expires → bounced to login.

**Gate:** Why does persisted Zustand state cause a "flash" on first render, and how do you fix it? What does an Axios response interceptor let you avoid repeating?

</details>

---

<details>
<summary><b><s>M5 — Workflow data model + CRUD</s></b></summary>


**Learn**
- [x] Graphs: node, edge, directed, DAG, cycle — this is the heart of the whole app
- [x] React Flow's node/edge shape (`id`, `type`, `position`, `data`; `source`, `target`) — store exactly this shape in a JSONB column
- [x] Ownership checks (user A must never read user B's workflow)
- [x] Pagination, filtering, sorting with Prisma
- [x] SQL `COUNT` + `GROUP BY` (Prisma `groupBy`) for dashboard metrics

**Build**
- [x] `Workflow` model: name, description, owner, status, trigger, nodes, edges, tags, version, lastExecutedAt
- [x] All `/api/workflows` routes except `generate` and `execute`
- [x] Version bump on update; duplicate resets version to 1
- [x] Graph validation: no cycles, edges point to real nodes, exactly one trigger
- [x] `GET /api/workflows/dashboard` metrics

**Done when:** tests prove user B gets 404 on user A's workflow, and a workflow with a cycle is rejected.

**Gate:** How do you detect a cycle? Why return 404 (not 403) for someone else's workflow? What's the risk of storing `version` without checking it on update?

</details>

---

<details>
<summary><b><s>M6 — React Flow canvas</s></b></summary>


**Learn**
- [x] React Flow: `ReactFlow`, `useNodesState`/`useEdgesState`, `onConnect`, custom node types, animated edges
- [x] HTML5 drag and drop (palette → canvas), `screenToFlowPosition`
- [x] Controlled vs uncontrolled state; where graph state lives (Zustand `workflowStore`)

**Build**
- [x] `lib/nodeCatalog.ts` — node types grouped: triggers, actions, AI, logic. Each with its config fields (revisit `satisfies`, deferred from M0)
- [x] `/workflows/[id]`: palette (left), canvas (center), config panel (right)
- [x] Select node → edit its config → save → reload shows the same graph
- [x] `/dashboard` with `MetricGrid` and workflow list

**Done when:** you can build a 3-node workflow by dragging, configure each node, save, refresh, and it's identical.

**Gate:** Why drive the config panel from the node catalog instead of hardcoding forms per node? What breaks if node IDs aren't unique?

</details>

---

<details>
<summary><b><s>M7 — LLMs + AI workflow generation</s></b></summary>


**Learn**
- [x] What an LLM API call is: messages (system/user/assistant), tokens, temperature, cost
- [x] Prompt design for **structured output**: ask for JSON matching a shape, give examples
- [x] Never trust LLM output: parse + validate with a schema (Zod), retry or fall back on failure
- [x] OpenRouter (one API, many models, OpenAI-compatible format) vs Gemini SDK
- [x] Fallback chain pattern: provider A → provider B → rule-based

**Build**
- [x] Deterministic rule-based builder FIRST (keyword match → template graph for: Discord notify, scheduled Discord post, webhook to HTTP request, invoice routing ending in a Discord message)
- [x] OpenRouter generator → validate → fall back to Gemini → fall back to rules
- [x] `POST /api/workflows/generate`
- [x] `/workflows/builder`: `PromptInputPanel`, `GraphPreviewPanel`, `WorkflowCanvas`, `WorkflowToolbar`

**Done when:** with NO API keys set, "post to Discord every morning at 9" still produces a valid graph. With keys, the LLM version passes the same validation.

**Gate:** Why build the rule-based one first? What do you do if the LLM returns a node type that isn't in your catalog? Why low temperature here?

</details>

---

<details>
<summary><b><s>M8 — Execution engine (no agents yet)</s></b></summary>


**Learn**
- [x] State machines: PENDING → RUNNING → COMPLETED/FAILED, plus RETRYING, PAUSED, CANCELLED. Draw the allowed transitions.
- [x] Topological sort (Kahn's algorithm) — the run order of the graph
- [x] Snapshots: why an execution stores a frozen copy of the workflow
- [x] How pause/cancel work: a flag the runner checks between nodes

**Build**
- [x] `Execution` and `ExecutionLog` models
- [x] Runner: sort nodes, run each with **mock handlers** (fake email, fake Slack), pass output to next node
- [x] `POST /api/workflows/:id/execute`, `GET /api/executions`, `/:id`, `/:id/timeline`
- [x] pause / resume / cancel endpoints — reject invalid transitions (can't resume a COMPLETED run)

**Done when:** executing a workflow creates an Execution + one log row per node, and cancelling mid-run stops before the next node.

**Gate:** Why snapshot instead of referencing the live workflow? Where in the loop does the runner check for pause? What happens to a node that's mid-call when you cancel?

</details>

---

<details>
<summary><b><s>M9 — Agents, built by hand</s></b></summary>


**Learn**
- [x] What "agent" means in general (LLM + tools + loop) vs what it means here (specialized step in a pipeline)
- [x] Shared state passed between agents
- [x] Error classification: MISSING_FIELDS, API_FAILURE, AUTH_EXPIRED, RATE_LIMIT, TRANSIENT — which are retryable?
- [x] Retry with exponential backoff + jitter
- [x] AgentMemory: what's worth remembering across runs

**Build**
- [x] Refactor M8's runner into: planner, execution, validation, recovery, monitoring, orchestrator — plain functions (revisit `never` exhaustive check on agent events, deferred from M0)
- [x] Planner emits order + confidence score
- [x] Recovery decides `retry_with_backoff` vs `escalate`
- [x] Monitoring writes every event to `ExecutionLog`
- [x] Unit test each agent in isolation

**Done when:** a mock node that fails twice with TRANSIENT then succeeds shows retry events in the timeline; AUTH_EXPIRED escalates immediately.

**Gate:** Why is RATE_LIMIT retryable but MISSING_FIELDS not? Why jitter? What does the orchestrator own that no single agent owns?

</details>

---

<details>
<summary><b><s>M10 — LangChain + LangGraph</s></b></summary>


**Learn**
- [x] **LangChain** = building blocks for LLM apps: chat models, prompt templates, output parsers, tools. Think "nice wrapper around LLM calls".
- [x] **LangGraph** = run a workflow as a graph of steps over shared state. Concepts: `StateGraph`, state schema, nodes, edges, **conditional edges**, checkpointer (save/resume).
- [x] Map it: your M9 agents = LangGraph nodes; recovery's retry/escalate = conditional edge; pause/resume = checkpointer
- [x] Dynamic `import()` in try/catch to detect if a package is installed

**Build**
- [x] Tiny standalone LangGraph toy first (3 nodes, one conditional edge) in a scratch file
- [x] Rebuild the M7 generator as a `StateGraph` with the same behaviour: call model, parse, next provider on failure, rules when none are left. Existing generator tests stay green.
- [x] Add the retry loop: on an invalid reply, send the error back to the same model, up to N tries, before moving to the next provider
- [ ] Optional: LangChain chat model + structured output in place of the hand-written provider calls
- [x] Port the M9 orchestrator to a `StateGraph` in `engine/graph.ts`, for practice (it solves no problem today: the path is fixed by `plan()` before the run). Nodes: plan, execute, recover, finish. Hand-rolled `run()` stays as the fallback; orchestrator tests run against both.
- [ ] Later: parallel nodes. Build the graph from the snapshot, one LangGraph node per workflow node, so nodes whose parents are done run together. Needs a merge rule for shared state, `currentNodeId` as a list, and a rule for one branch failing. The hand-rolled fallback stays sequential.

**Done when:** a model reply that is invalid once and valid on the second try produces a graph from that same provider, without falling back.

**Gate:** What does LangGraph give you that your hand-rolled loop didn't? When is LangChain overkill? How does a conditional edge replace an `if` in your orchestrator?

</details>

---

<details>
<summary><b><s>M11 — Real-time with Socket.IO</s></b></summary>


**Learn**
- [x] HTTP polling vs WebSockets; what Socket.IO adds (rooms, reconnect, fallbacks)
- [x] Rooms: one room per execution, client joins `execution:<id>`
- [x] Authenticating the socket handshake with the JWT
- [x] Notifications: persist first, then push

**Build**
- [x] `config/socket.ts` (server: cookie auth at connect, ownership check before joining a room)
- [x] `lib/socket.ts` (client)
- [x] Monitoring agent emits every event to the execution's room
- [x] Live timeline with color-coded agent badges
- [x] `Notification` model, `GET /api/notifications`, drawer in `AppShell`
- [x] `/executions` list with live status updates

**Done when:** open two tabs, run a workflow in one, watch the timeline fill live in the other.

**Gate:** What happens to events emitted before the client joins the room — how do you avoid missing them? Why persist a notification before emitting it?

</details>

---

<details>
<summary><b><s>M12 — Background queues with BullMQ</s></b></summary>


**Learn**
- [x] Why background jobs: HTTP request shouldn't wait for a 30s workflow
- [x] Redis basics (key-value, in-memory, what BullMQ stores there)
- [x] BullMQ: Queue, Worker, Job, `attempts`, `backoff`, job events
- [x] Fallback: in-memory queue when `REDIS_URL` not set — same interface

**Build**
- [x] `/execute` now enqueues a job and returns the execution ID immediately
- [x] Worker picks it up and runs the orchestrator
- [x] Wire pause/cancel to the job
- [x] In-memory fallback behind the same interface

**Done when:** kill the server mid-run with Redis on, restart, and the job continues or retries cleanly.

**Gate:** Recovery agent retries AND BullMQ retries — who owns what, so you don't retry 3x3=9 times? What's lost with the in-memory fallback?

</details>

---

<details>
<summary><b><s>M13 — Integrations + OAuth</s></b></summary>


**Learn**
- [x] OAuth 2.0 Authorization Code flow, step by step: start → provider consent → callback with code → exchange for tokens
- [x] `state` parameter (CSRF protection), scopes, access vs refresh token, expiry
- [x] Encryption at rest: AES-256-GCM with Node `crypto`, IV, auth tag. Why encrypt (not hash) tokens.
- [x] One common interface (`baseIntegration.ts`) for all providers

**Build (in this order)**
- [x] `Integration` model + encrypt/decrypt helpers (`CREDENTIAL_ENCRYPTION_KEY`)
- [x] `baseIntegration` interface
- [x] **Discord** via OAuth2 `webhook.incoming` scope (user picks channel on consent screen; store encrypted webhook URL + tokens), post messages to the webhook → swap the mock handler for real. Disconnect deletes the webhook.
- [ ] Auto-refresh expired access tokens: deferred to v2 (Discord webhook URLs never expire; Gmail/Slack need it)
- [ ] v2 (after M15): Slack → Google Sheets → Gmail, same `baseIntegration` interface
- [x] `INTEGRATION_NOT_CONNECTED` / `AUTH_EXPIRED` show up in the timeline
- [x] `/integrations` page: status, connect, reconnect, test, enable/disable

**Done when:** a Discord-notify workflow generated from a prompt actually posts a message, and disconnecting Discord makes the next run show `INTEGRATION_NOT_CONNECTED` in the timeline.

**Gate:** Walk through OAuth code flow from memory. What attack does `state` stop? Why must the IV be random per encryption? Where could a decrypted token accidentally leak?

</details>

---

<details>
<summary><b><s>M14 — Remaining pages + polish</s></b></summary>


- [x] Live execution view (n8n-style): read-only canvas of the run's snapshot, nodes colored done / running / retrying / failed / waiting / not reached, live over the socket, click a node for output or error; timeline folds below
- [x] Stuck runs: on server start, mark RUNNING/RETRYING runs that have no queue job as FAILED
- [x] `/settings`: profile, role, API-key status, encryption-key health, logout
- [x] `/` landing page
- [x] Skeleton loaders, empty states, responsive checks, dark theme
- [x] Retry execution from `/executions` and the editor

**Done when:** every page in the spec works on a phone-width screen.

</details>

---

<details>
<summary><b><s>M15 — Hardening + ship</s></b></summary>


**Learn**
- [x] Security checklist (spec line 155) — go through each line
- [x] Test coverage, what's worth testing
- [x] Playwright E2E for the ONE critical flow
- [x] Deploy: frontend (Vercel), backend (Render/Railway/Fly), managed Postgres (Neon/Supabase), Upstash Redis

**Build**
- [x] Grep logs for any token leak
- [x] Coverage ≥ 80% on server services + agents
- [ ] E2E: register → generate workflow → save → execute → see timeline complete
- [ ] Deploy

**Done when:** the spec's "Final Expected Outcome" (line 158) works on the deployed URL.

</details>

---

<details>
<summary><b>M16 — Close the spec gaps</b></summary>

Found by checking `projects-specs.md` against the code on 2026-12-21. Intended differences (Postgres, Discord-only v1, Zod) are left out.

**Build** (in suggested order)
- [ ] **Make the LLM prompt step call a real AI** — `server/src/engine/handlers.ts` `llmPrompt` returns `Mock reply to: <prompt>`, a placeholder from M8. Reuse `PROVIDERS` from `services/generation/providers.ts` (OpenRouter first, Gemini fallback); with no key configured, fail with a clear error instead of faking a reply. Doable now.
- [ ] **Make the HTTP request step call the URL** — `httpRequest` returns `{ mock: true }`. Use `fetch` with a timeout, size limit and a block on private/internal addresses (SSRF). Doable now.
- [ ] **Make the Condition step actually decide** — `condition` always passes. Use a small safe expression evaluator (no `eval`), and skip the branch that fails. Doable now.
- [ ] **Let Webhook and Schedule triggers start runs** — no webhook endpoint and no timed jobs exist, so only Manual trigger works. Webhook: a public `POST /api/v1/hooks/:workflowId/:secret` route. Schedule: BullMQ job schedulers (cron) when the workflow is ACTIVE. Doable now; the schedule part needs Redis.
- [ ] **Add the AI activity feed to the dashboard** — spec wants an AI activity panel with live execution events; the dashboard only has metric cards and the workflow list. Read recent ExecutionLog rows and add live socket events. Doable now.
- [ ] **Save old versions of a workflow** — `versionHistory` column exists but is never written; saving only bumps `version`. Push the previous graph on each save and show it in the editor. Doable now.
- [ ] **Let the agents remember across runs** — `AgentMemory` table is never used. Example: recovery agent stores which errors keep failing per workflow and escalates sooner. Doable, but decide what is worth remembering first.
- [ ] **Give the admin role real powers** — `requireRole` exists but no route uses it. Example: admin-only system status or user list. Doable now.
- [ ] **Sort the executions list** — workflows list sorts, executions only filters. Add `sort`/`order` to `listExecutionsQuerySchema`. Doable now, small.
- [ ] **Cover email and sheet prompts in the no-AI builder** — rule-based builder handles invoices and Discord, not "send email" or "sheet append". Needs the Gmail and Sheets steps, so it waits for v2 integrations.
- [ ] **Finish the settings page** — notification preferences and credential management (deferred in M14). Doable now.

**Done when:** a generated workflow with an LLM step, an HTTP step and a condition runs for real, and a webhook call starts a run.

</details>

---

## Progress

| Milestone | Status |
|---|---|
| M0 Foundations | done |
| M1 Express | done |
| M2 Postgres + Prisma | done |
| M3 Auth | done |
| M4 Next.js | done |
| M5 Workflow CRUD | done |
| M6 Canvas | done |
| M7 AI generation | done |
| M8 Execution engine | done |
| M9 Agents by hand | done |
| M10 LangGraph | done |
| M11 Real-time | done |
| M12 Queues | done |
| M13 Integrations | done |
| M14 Pages + polish | done |
| M15 Ship | done |
| M16 Spec gaps | ☐ |


