import { afterAll, beforeAll, describe, expect, it } from "vitest"
import request from "supertest"
import app from "../../app.js"
import { prisma } from "../../config/db.js"
import { AgentError } from "../../engine/agents/recoveryAgent.js"
import { handlers, type NodeHandler } from "../../engine/handlers.js"
import { runExecution } from "../../engine/runExecution.js"
import { ACCESS_COOKIE } from "../../helpers/authCookies.js"
import { signToken } from "../../helpers/tokens.js"
import { NOTIFICATIONS_BASE_PATH } from "../../routes/notification.routes.js"
import { edge, node } from "../workflows/graphFixtures.js"

const EMAIL_PREFIX = `notification-test-${Date.now()}`
const graph = { nodes: [node("T", "trigger"), node("A")], edges: [edge("T", "A")] }

let ownerCookie = ""
let strangerCookie = ""
let workflowId = ""

async function cookieFor(tag: string): Promise<{ id: string; cookie: string }> {
    const user = await prisma.user.create({ data: { name: tag, email: `${EMAIL_PREFIX}-${tag}@example.com`, passwordHash: "x" } })
    return { id: user.id, cookie: `${ACCESS_COOKIE}=${signToken(user, "access")}` }
}

async function runWith(httpRequest: NodeHandler): Promise<string> {
    const { id } = await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph } })
    await runExecution(id, { handlers: { ...handlers, httpRequest }, sleep: async () => {}, random: () => 0 })
    return id
}

const notificationsOf = (executionId: string): Promise<{ type: string; message: string }[]> =>
    prisma.notification.findMany({ where: { executionId }, select: { type: true, message: true } })
const listFor = (cookie: string): request.Test => request(app).get(NOTIFICATIONS_BASE_PATH).set("Cookie", cookie)

beforeAll(async () => {
    const owner = await cookieFor("owner")
    ownerCookie = owner.cookie
    strangerCookie = (await cookieFor("stranger")).cookie
    workflowId = (await prisma.workflow.create({ data: { userId: owner.id, name: "Lead flow", trigger: {}, ...graph } })).id
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
    await prisma.$disconnect()
})

describe("run notifications", () => {
    it("saves one SUCCESS notification when a run completes", async () => {
        const id = await runWith(async () => ({ ok: true }))
        expect(await notificationsOf(id)).toEqual([{ type: "SUCCESS", message: '"Lead flow" finished successfully' }])
    })

    it("saves an ESCALATION notification when recovery gives up on a node", async () => {
        const id = await runWith(async () => {
            throw new AgentError("AUTH_EXPIRED", "token expired")
        })
        expect(await notificationsOf(id)).toEqual([{ type: "ESCALATION", message: '"Lead flow" stopped: token expired' }])
    })

    it("saves nothing when the user cancels a run", async () => {
        const { id } = await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph } })
        await request(app).post(`/api/v1/executions/${id}/cancel`).set("Cookie", ownerCookie).expect(200)
        expect(await notificationsOf(id)).toEqual([])
    })
})

describe("notification routes", () => {
    it("lists only the caller's notifications, newest first, with the unread count", async () => {
        const owner = await listFor(ownerCookie)
        expect(owner.status).toBe(200)
        expect(owner.body.data.unreadCount).toBe(2)
        expect(owner.body.data.items.map((item: { type: string }) => item.type)).toEqual(["ESCALATION", "SUCCESS"])

        const stranger = await listFor(strangerCookie)
        expect(stranger.body.data).toEqual({ items: [], unreadCount: 0 })
    })

    it("marks every notification read", async () => {
        await request(app).post(`${NOTIFICATIONS_BASE_PATH}/read`).set("Cookie", ownerCookie).expect(204)
        const { body } = await listFor(ownerCookie)
        expect(body.data.unreadCount).toBe(0)
        expect(body.data.items.every((item: { isRead: boolean }) => item.isRead)).toBe(true)
    })

    it("rejects a caller who is not logged in", async () => {
        await request(app).get(NOTIFICATIONS_BASE_PATH).expect(401)
    })
})
