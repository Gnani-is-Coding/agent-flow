import { afterAll, beforeAll, describe, expect, it } from "vitest"
import request from "supertest"
import app from "../../app.js"
import { prisma } from "../../config/db.js"
import { ACCESS_COOKIE } from "../../helpers/authCookies.js"
import { signToken } from "../../helpers/tokens.js"
import { EXECUTIONS_BASE_PATH } from "../../routes/execution.routes.js"
import { LOST_IN_RESTART } from "../../services/execution.service.js"
import { Services } from "../../services/index.js"
import { edge, node } from "../workflows/graphFixtures.js"

const EMAIL_PREFIX = `retry-test-${Date.now()}`
const graph = { nodes: [node("T", "trigger"), node("A")], edges: [edge("T", "A")] }

let workflowId = ""
let ownerCookie = ""
let strangerCookie = ""

async function cookieFor(tag: string): Promise<{ id: string; cookie: string }> {
    const user = await prisma.user.create({ data: { name: tag, email: `${EMAIL_PREFIX}-${tag}@example.com`, passwordHash: "x" } })
    return { id: user.id, cookie: `${ACCESS_COOKIE}=${signToken(user, "access")}` }
}

const executionWith = async (status: "FAILED" | "RUNNING" | "RETRYING" | "PENDING" | "PAUSED"): Promise<string> =>
    (await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph, status, input: { order: 7 } } })).id

beforeAll(async () => {
    const owner = await cookieFor("owner")
    ownerCookie = owner.cookie
    strangerCookie = (await cookieFor("stranger")).cookie
    workflowId = (await prisma.workflow.create({ data: { userId: owner.id, name: "Retry me", trigger: {}, ...graph } })).id
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
    await prisma.$disconnect()
})

describe("POST /executions/:id/retry", () => {
    it("starts a new run of the same workflow with the same input", async () => {
        const failedId = await executionWith("FAILED")
        const res = await request(app).post(`${EXECUTIONS_BASE_PATH}/${failedId}/retry`).set("Cookie", ownerCookie)

        expect(res.status).toBe(202)
        const retried = await prisma.execution.findUniqueOrThrow({ where: { id: res.body.data.execution.id } })
        expect(retried.id).not.toBe(failedId)
        expect(retried.workflowId).toBe(workflowId)
        expect(retried.input).toEqual({ order: 7 })
    })

    it("is 404 for someone else's run", async () => {
        const failedId = await executionWith("FAILED")
        expect((await request(app).post(`${EXECUTIONS_BASE_PATH}/${failedId}/retry`).set("Cookie", strangerCookie)).status).toBe(404)
    })
})

describe("failLostRuns", () => {
    it("fails unfinished runs that have no job, and leaves paused and finished runs alone", async () => {
        const [running, retrying, pending, paused, failed] = await Promise.all([
            executionWith("RUNNING"),
            executionWith("RETRYING"),
            executionWith("PENDING"),
            executionWith("PAUSED"),
            executionWith("FAILED"),
        ])

        await Services.execution.failLostRuns()

        const rows = await prisma.execution.findMany({ where: { id: { in: [running, retrying, pending, paused, failed] } } })
        const statusOf = (id: string) => rows.find((row) => row.id === id)
        for (const id of [running, retrying, pending]) {
            expect(statusOf(id)).toMatchObject({ status: "FAILED", error: { message: LOST_IN_RESTART } })
        }
        expect(statusOf(paused)?.status).toBe("PAUSED")
    })
})

describe("GET /auth/system-status", () => {
    it("reports what's set up without sending any key", async () => {
        const res = await request(app).get("/api/v1/auth/system-status").set("Cookie", ownerCookie)
        expect(res.status).toBe(200)
        expect(res.body.data).toMatchObject({ encryptionKey: true, queue: "memory", discordApp: true })
        expect(JSON.stringify(res.body)).not.toMatch(/test-client-secret|sk-|AIza/)
    })

    it("needs login", async () => {
        expect((await request(app).get("/api/v1/auth/system-status")).status).toBe(401)
    })
})

describe("POST /auth/socket-token", () => {
    it("gives a logged-in user a short-lived socket token that can't be used as a login", async () => {
        const res = await request(app).post("/api/v1/auth/socket-token").set("Cookie", ownerCookie)
        expect(res.status).toBe(200)
        const asLogin = await request(app).get("/api/v1/auth/me").set("Cookie", `accessToken=${res.body.data.token}`)
        expect(asLogin.status).toBe(401)
    })

    it("needs login", async () => {
        expect((await request(app).post("/api/v1/auth/socket-token")).status).toBe(401)
    })
})
