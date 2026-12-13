import { afterAll, beforeAll, describe, expect, it } from "vitest"
import request from "supertest"
import type { WorkflowNode } from "@agentflow/shared"
import app from "../../app.js"
import { prisma } from "../../config/db.js"
import { ACCESS_COOKIE } from "../../helpers/authCookies.js"
import { signToken } from "../../helpers/tokens.js"
import { EXECUTIONS_BASE_PATH } from "../../routes/execution.routes.js"
import { WORKFLOWS_BASE_PATH } from "../../routes/workflow.routes.js"
import { edge, node } from "../workflows/graphFixtures.js"

const EMAIL_PREFIX = `execution-test-${Date.now()}`
const POLL_MS = 20
const POLL_TIMEOUT_MS = 5000

const delayNode: WorkflowNode = { ...node("D", "logic"), data: { kind: "delay", label: "D", config: { seconds: 1 } } }
const quickGraph = { nodes: [node("T", "trigger"), node("A"), node("B")], edges: [edge("T", "A"), edge("A", "B")] }
const slowGraph = { nodes: [node("T", "trigger"), delayNode, node("B")], edges: [edge("T", "D"), edge("D", "B")] }

let cookieA = ""
let cookieB = ""

async function cookieFor(tag: string): Promise<string> {
    const user = await prisma.user.create({ data: { name: tag, email: `${EMAIL_PREFIX}-${tag}@example.com`, passwordHash: "x" } })
    return `${ACCESS_COOKIE}=${signToken(user, "access")}`
}

async function execute(graph: typeof quickGraph): Promise<string> {
    const created = await request(app).post(WORKFLOWS_BASE_PATH).set("Cookie", cookieA).send({ name: "Run me", trigger: {}, ...graph })
    const res = await request(app).post(`${WORKFLOWS_BASE_PATH}/${created.body.data.workflow.id}/execute`).set("Cookie", cookieA).send({})
    expect(res.status).toBe(202)
    return res.body.data.execution.id
}

async function waitUntil(check: () => Promise<boolean>): Promise<void> {
    const deadline = Date.now() + POLL_TIMEOUT_MS
    while (!(await check())) {
        if (Date.now() > deadline) throw new Error("Timed out waiting for execution")
        await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    }
}

const statusOf = async (id: string): Promise<string> => (await prisma.execution.findUniqueOrThrow({ where: { id } })).status
const completedNodes = async (id: string): Promise<string[]> =>
    (await prisma.executionLog.findMany({ where: { executionId: id, eventType: "NODE_COMPLETED" } })).map((log) => log.nodeId ?? "").sort()
const control = (id: string, action: string, cookie = cookieA): request.Test =>
    request(app).post(`${EXECUTIONS_BASE_PATH}/${id}/${action}`).set("Cookie", cookie)
const stoppedLogged = (id: string) => async (): Promise<boolean> =>
    (await prisma.executionLog.count({ where: { executionId: id, eventType: "RUN_STOPPED" } })) > 0

beforeAll(async () => {
    cookieA = await cookieFor("a")
    cookieB = await cookieFor("b")
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
    await prisma.$disconnect()
})

describe("execute", () => {
    it("creates an execution with one completed log per node", async () => {
        const id = await execute(quickGraph)
        await waitUntil(async () => (await statusOf(id)) === "COMPLETED")

        expect(await completedNodes(id)).toEqual(["A", "B", "T"])
        const timeline = await request(app).get(`${EXECUTIONS_BASE_PATH}/${id}/timeline`).set("Cookie", cookieA)
        expect(timeline.body.data.logs).toHaveLength(4) // plan + 3 nodes
    })

    it("rejects a graph with no trigger", async () => {
        const created = await request(app).post(WORKFLOWS_BASE_PATH).set("Cookie", cookieA).send({ name: "Broken", trigger: {}, nodes: [node("A")], edges: [] })
        const res = await request(app).post(`${WORKFLOWS_BASE_PATH}/${created.body.data.workflow.id}/execute`).set("Cookie", cookieA).send({})
        expect(res.status).toBe(400)
    })
})

describe("controls", () => {
    it("cancel mid-run stops before the next node", async () => {
        const id = await execute(slowGraph)
        await waitUntil(async () => (await prisma.execution.findUniqueOrThrow({ where: { id } })).currentNodeId === "D")

        expect((await control(id, "cancel")).status).toBe(200)
        await waitUntil(stoppedLogged(id))

        expect(await statusOf(id)).toBe("CANCELLED")
        expect(await completedNodes(id)).toEqual(["D", "T"])
    })

    it("pause then resume finishes without re-running done nodes", async () => {
        const id = await execute(slowGraph)
        await waitUntil(async () => (await prisma.execution.findUniqueOrThrow({ where: { id } })).currentNodeId === "D")

        expect((await control(id, "pause")).status).toBe(200)
        await waitUntil(stoppedLogged(id))
        expect((await control(id, "resume")).status).toBe(200)
        await waitUntil(async () => (await statusOf(id)) === "COMPLETED")

        expect(await completedNodes(id)).toEqual(["B", "D", "T"])
    })

    it("refuses to resume a completed run", async () => {
        const id = await execute(quickGraph)
        await waitUntil(async () => (await statusOf(id)) === "COMPLETED")
        expect((await control(id, "resume")).status).toBe(409)
    })

    it("lists the owner's runs with the name of each run's workflow", async () => {
        const id = await execute(quickGraph)
        const list = await request(app).get(EXECUTIONS_BASE_PATH).set("Cookie", cookieA)

        expect(list.body.data.items.find((item: { id: string }) => item.id === id)).toMatchObject({ workflow: { name: "Run me" } })
    })

    it("hides another user's execution", async () => {
        const id = await execute(quickGraph)
        const [read, cancel, list] = await Promise.all([
            request(app).get(`${EXECUTIONS_BASE_PATH}/${id}`).set("Cookie", cookieB),
            control(id, "cancel", cookieB),
            request(app).get(EXECUTIONS_BASE_PATH).set("Cookie", cookieB),
        ])
        expect([read.status, cancel.status]).toEqual([404, 404])
        expect(list.body.data.total).toBe(0)
    })
})
