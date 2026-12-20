import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { prisma } from "../../config/db.js"
import { AgentError } from "../../engine/agents/recoveryAgent.js"
import { handlers, type NodeHandler } from "../../engine/handlers.js"
import { runExecution, type Engine, type OrchestratorDeps } from "../../engine/runExecution.js"
import { edge, node } from "../workflows/graphFixtures.js"

const EMAIL = `orchestrator-test-${Date.now()}@example.com`
const graph = { nodes: [node("T", "trigger"), node("A")], edges: [edge("T", "A")] }

let workflowId = ""

async function runWith(engine: Engine, httpRequest: NodeHandler): Promise<string> {
    const { id } = await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph } })
    const deps: OrchestratorDeps = { handlers: { ...handlers, httpRequest }, sleep: async () => {}, random: () => 0, engine }
    await runExecution(id, deps)
    return id
}

async function timeline(executionId: string): Promise<{ agent: string; eventType: string }[]> {
    return prisma.executionLog.findMany({ where: { executionId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { agent: true, eventType: true } })
}

const statusOf = async (id: string): Promise<string> => (await prisma.execution.findUniqueOrThrow({ where: { id } })).status

beforeAll(async () => {
    const user = await prisma.user.create({ data: { name: "orchestrator", email: EMAIL, passwordHash: "x" } })
    const workflow = await prisma.workflow.create({ data: { userId: user.id, name: "Flaky", trigger: {}, ...graph } })
    workflowId = workflow.id
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } })
    await prisma.$disconnect()
})

describe.each<Engine>(["langgraph", "hand-rolled"])("orchestrator on %s", (engine) => {
    it("retries a TRANSIENT failure twice, then completes", async () => {
        let calls = 0
        const flaky: NodeHandler = async () => {
            calls++
            if (calls <= 2) throw new AgentError("TRANSIENT", `flake ${calls}`)
            return { ok: true }
        }

        const id = await runWith(engine, flaky)

        expect(await statusOf(id)).toBe("COMPLETED")
        expect((await prisma.execution.findUniqueOrThrow({ where: { id } })).retryCount).toBe(2)
        const planLog = await prisma.executionLog.findFirstOrThrow({ where: { executionId: id, eventType: "PLAN_CREATED" } })
        expect(planLog.metadata).toMatchObject({ engine })
        expect(await timeline(id)).toEqual([
            { agent: "PLANNER", eventType: "PLAN_CREATED" },
            { agent: "EXECUTION", eventType: "NODE_COMPLETED" },
            { agent: "RECOVERY", eventType: "NODE_RETRYING" },
            { agent: "RECOVERY", eventType: "NODE_RETRYING" },
            { agent: "EXECUTION", eventType: "NODE_COMPLETED" },
        ])
    })

    it("continues a run that crashed while waiting to retry", async () => {
        const { id } = await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph, status: "RETRYING" } })

        await runExecution(id, { handlers: { ...handlers, httpRequest: async () => ({ ok: true }) }, sleep: async () => {}, random: () => 0, engine })

        expect(await statusOf(id)).toBe("COMPLETED")
    })

    it("escalates AUTH_EXPIRED without retrying", async () => {
        const id = await runWith(engine, async () => {
            throw new AgentError("AUTH_EXPIRED", "token expired")
        })

        expect(await statusOf(id)).toBe("FAILED")
        const events = (await timeline(id)).map((log) => log.eventType)
        expect(events).toContain("ESCALATED")
        expect(events).not.toContain("NODE_RETRYING")
    })
})

describe("a Discord node without a Discord connection", () => {
    it.each<Engine>(["langgraph", "hand-rolled"])("fails at once with INTEGRATION_NOT_CONNECTED (%s)", async (engine) => {
        const id = await runWith(engine, handlers.discordMessage)
        const execution = await prisma.execution.findUniqueOrThrow({ where: { id } })

        expect(execution.status).toBe("FAILED")
        expect(execution.error).toMatchObject({ kind: "INTEGRATION_NOT_CONNECTED", message: "Discord isn't connected" })
        expect((await timeline(id)).map((log) => log.eventType)).not.toContain("NODE_RETRYING")
    })
})
