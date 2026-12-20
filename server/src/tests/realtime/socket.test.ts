import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { io as connect, type Socket } from "socket.io-client"
import { NOTIFICATION_EVENT, SOCKET_EVENTS, type ExecutionEventPayload, type ExecutionStatusPayload, type NotificationRecord, type WatchReply } from "@agentflow/shared"
import { prisma } from "../../config/db.js"
import { closeSocket, initSocket } from "../../config/socket.js"
import { record } from "../../engine/agents/monitoringAgent.js"
import { moveStatus } from "../../engine/transitions.js"
import { ACCESS_COOKIE } from "../../helpers/authCookies.js"
import { signToken } from "../../helpers/tokens.js"
import { registerExecutionHandlers } from "../../sockets/execution.socket.js"
import { edge, node } from "../workflows/graphFixtures.js"

const EMAIL_PREFIX = `socket-test-${Date.now()}`
const QUIET_MS = 200
const graph = { nodes: [node("T", "trigger"), node("A")], edges: [edge("T", "A")] }

let url = ""
let ownerCookie = ""
let strangerCookie = ""
let executionId = ""
let workflowId = ""
const open: Socket[] = []

async function cookieFor(tag: string): Promise<{ id: string; cookie: string }> {
    const user = await prisma.user.create({ data: { name: tag, email: `${EMAIL_PREFIX}-${tag}@example.com`, passwordHash: "x" } })
    return { id: user.id, cookie: `${ACCESS_COOKIE}=${signToken(user, "access")}` }
}

function connectWithToken(token: string): Promise<Socket> {
    const socket = connect(url, { transports: ["websocket"], reconnection: false, forceNew: true, auth: { token } })
    open.push(socket)
    return new Promise((resolve, reject) => {
        socket.once("connect", () => resolve(socket))
        socket.once("connect_error", reject)
    })
}

function connectWith(cookie?: string): Promise<Socket> {
    const socket = connect(url, { transports: ["websocket"], reconnection: false, forceNew: true, extraHeaders: cookie ? { Cookie: cookie } : {} })
    open.push(socket)
    return new Promise((resolve, reject) => {
        socket.once("connect", () => resolve(socket))
        socket.once("connect_error", reject)
    })
}

const watch = (socket: Socket): Promise<WatchReply> => socket.emitWithAck(SOCKET_EVENTS.watchExecution, executionId)
const logStep = (message: string): Promise<void> => record(executionId, "EXECUTION", { nodeId: "A", eventType: "NODE_COMPLETED", message })

beforeAll(async () => {
    const owner = await cookieFor("owner")
    ownerCookie = owner.cookie
    strangerCookie = (await cookieFor("stranger")).cookie

    const workflow = await prisma.workflow.create({ data: { userId: owner.id, name: "Watched", trigger: {}, ...graph } })
    workflowId = workflow.id
    executionId = (await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph } })).id

    const httpServer = createServer()
    initSocket(httpServer, registerExecutionHandlers)
    await new Promise<void>((resolve) => httpServer.listen(0, resolve))
    url = `http://localhost:${(httpServer.address() as AddressInfo).port}`
})

afterEach(() => {
    for (const socket of open.splice(0)) socket.disconnect()
})

afterAll(async () => {
    await closeSocket()
    await prisma.user.deleteMany({ where: { email: { startsWith: EMAIL_PREFIX } } })
    await prisma.$disconnect()
})

describe("execution socket", () => {
    it("refuses a connection without a valid access cookie", async () => {
        await expect(connectWith()).rejects.toThrow("Not authenticated")
        await expect(connectWith(`${ACCESS_COOKIE}=garbage`)).rejects.toThrow("Invalid token")
    })

    it("pushes each recorded event to a socket watching its own execution", async () => {
        const socket = await connectWith(ownerCookie)
        expect(await watch(socket)).toEqual({ ok: true })

        const received = new Promise<ExecutionEventPayload>((resolve) => socket.once(SOCKET_EVENTS.executionEvent, resolve))
        await logStep("A done")

        expect(await received).toMatchObject({ executionId, eventType: "NODE_COMPLETED", message: "A done", agent: "EXECUTION" })
    })

    it("pushes a status change to a watching socket", async () => {
        const socket = await connectWith(ownerCookie)
        await watch(socket)

        const received = new Promise<ExecutionStatusPayload>((resolve) => socket.once(SOCKET_EVENTS.executionStatus, resolve))
        expect(await moveStatus(executionId, "RUNNING")).toBe(true)

        expect(await received).toEqual({ executionId, status: "RUNNING" })
    })

    it("refuses a watch on someone else's execution and sends that socket nothing", async () => {
        const socket = await connectWith(strangerCookie)
        expect(await watch(socket)).toEqual({ ok: false, error: "Execution not found" })

        const received: unknown[] = []
        socket.on(SOCKET_EVENTS.executionEvent, (event) => received.push(event))
        await logStep("private")
        await new Promise((resolve) => setTimeout(resolve, QUIET_MS))

        expect(received).toEqual([])
    })

    it("pushes a run's notification to every socket of its owner and to nobody else", async () => {
        const [ownerTab, strangerTab] = await Promise.all([connectWith(ownerCookie), connectWith(strangerCookie)])
        const finished = await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph, status: "RUNNING" } })

        const forStranger: unknown[] = []
        strangerTab.on(NOTIFICATION_EVENT, (notification) => forStranger.push(notification))
        const received = new Promise<NotificationRecord>((resolve) => ownerTab.once(NOTIFICATION_EVENT, resolve))
        await moveStatus(finished.id, "COMPLETED")

        expect(await received).toMatchObject({ executionId: finished.id, type: "SUCCESS", isRead: false })
        await new Promise((resolve) => setTimeout(resolve, QUIET_MS))
        expect(forStranger).toEqual([])
    })

    it("pushes a status change to the owner's sockets that never watched the run, and to nobody else", async () => {
        const [ownerTab, strangerTab] = await Promise.all([connectWith(ownerCookie), connectWith(strangerCookie)])
        const run = await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph } })

        const forStranger: unknown[] = []
        strangerTab.on(SOCKET_EVENTS.executionStatus, (payload) => forStranger.push(payload))
        const received = new Promise<ExecutionStatusPayload>((resolve) => ownerTab.once(SOCKET_EVENTS.executionStatus, resolve))
        await moveStatus(run.id, "RUNNING")

        expect(await received).toEqual({ executionId: run.id, status: "RUNNING" })
        await new Promise((resolve) => setTimeout(resolve, QUIET_MS))
        expect(forStranger).toEqual([])
    })

    it("sends a status change once to a socket that is in both the run's room and its user's room", async () => {
        const socket = await connectWith(ownerCookie)
        const run = await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph } })
        await socket.emitWithAck(SOCKET_EVENTS.watchExecution, run.id)

        const received: ExecutionStatusPayload[] = []
        socket.on(SOCKET_EVENTS.executionStatus, (payload) => received.push(payload))
        await moveStatus(run.id, "RUNNING")
        await new Promise((resolve) => setTimeout(resolve, QUIET_MS))

        expect(received).toEqual([{ executionId: run.id, status: "RUNNING" }])
    })

    it("rejects a watch request whose id is not a uuid", async () => {
        const socket = await connectWith(ownerCookie)
        expect(await socket.emitWithAck(SOCKET_EVENTS.watchExecution, "42")).toEqual({ ok: false, error: "Invalid execution id" })
    })
})

describe("socket token in the handshake (client and server on different sites)", () => {
    it("connects with a socket token and no cookie", async () => {
        const user = await prisma.user.findFirstOrThrow({ where: { email: `${EMAIL_PREFIX}-owner@example.com` } })
        const socket = await connectWithToken(signToken(user, "socket"))
        expect(socket.connected).toBe(true)
    })

    it("refuses an access token passed as a socket token", async () => {
        const user = await prisma.user.findFirstOrThrow({ where: { email: `${EMAIL_PREFIX}-owner@example.com` } })
        await expect(connectWithToken(signToken(user, "access"))).rejects.toThrow("Invalid token")
    })
})

