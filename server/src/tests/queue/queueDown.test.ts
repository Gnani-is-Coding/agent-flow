import { afterAll, beforeAll, expect, it, vi } from "vitest"
import request from "supertest"
import app from "../../app.js"
import { prisma } from "../../config/db.js"
import { ACCESS_COOKIE } from "../../helpers/authCookies.js"
import { signToken } from "../../helpers/tokens.js"
import { WORKFLOWS_BASE_PATH } from "../../routes/workflow.routes.js"
import { edge, node } from "../workflows/graphFixtures.js"

vi.mock("../../queue/executionQueue.js", () => ({
    createExecutionQueue: () => ({
        enqueue: async () => {
            throw new Error("Redis is down")
        },
        close: async () => {},
    }),
}))

const EMAIL = `queue-down-test-${Date.now()}@example.com`
const graph = { nodes: [node("T", "trigger"), node("A")], edges: [edge("T", "A")] }

let cookie = ""

beforeAll(async () => {
    const user = await prisma.user.create({ data: { name: "queue-down", email: EMAIL, passwordHash: "x" } })
    cookie = `${ACCESS_COOKIE}=${signToken(user, "access")}`
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } })
    await prisma.$disconnect()
})

it("answers 503 and cancels the run when the job can't be queued", async () => {
    const created = await request(app).post(WORKFLOWS_BASE_PATH).set("Cookie", cookie).send({ name: "Queue down", trigger: {}, ...graph })
    const workflowId = created.body.data.workflow.id

    const res = await request(app).post(`${WORKFLOWS_BASE_PATH}/${workflowId}/execute`).set("Cookie", cookie).send({})

    expect(res.status).toBe(503)
    const execution = await prisma.execution.findFirstOrThrow({ where: { workflowId } })
    expect(execution.status).toBe("CANCELLED")
})
