# AgentFlow

Describe an automation in one sentence. AgentFlow turns it into a workflow, lets you edit it on a canvas, and runs it while you watch each step live.

![AgentFlow demo: describe a workflow, generate it, open it in the editor, run it and watch it complete](docs/demo.gif)

**Live app:** https://agentflow-two-mauve.vercel.app (the free server sleeps when idle, so the first request can take up to a minute)

## What it does

- **AI builder:** a sentence becomes a workflow (trigger, AI, delay, condition, HTTP and Discord steps)
- **Canvas editor:** drag, connect and configure steps, with versioned saves
- **Live runs:** each step lights up as it runs, with an event log, retries and failure reasons
- **Recovery agents:** failed steps are classified and retried or explained
- **Discord integration:** connect with OAuth and post messages from a workflow

## Stack

| Part | Tech |
|---|---|
| Client | Next.js (Pages Router), Tailwind, Zustand, React Flow |
| Server | Express 5, TypeScript, Prisma 7, LangGraph, Socket.IO |
| Jobs | BullMQ on Redis |
| Data | Postgres |
| Hosting | Vercel (client), Render (server), Neon (Postgres), Upstash (Redis) |

## Run it locally

Needs [Bun](https://bun.sh) and Docker.

```bash
bun install
docker compose up -d                       # Postgres and Redis
cp server/.env.example server/.env.local   # fill in the values
cp client/.env.example client/.env.local
cd server && bun run db:migrate:dev && cd ..
bun run dev                                # client on :3000, server on :3010
```

## Tests

```bash
cd server && bun run test          # unit and integration tests (Vitest)
cd client && bun run test:e2e      # register, generate, save, run (Playwright)
```
