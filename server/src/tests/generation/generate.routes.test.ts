import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import request from "supertest"
import { MAX_PROMPT_LENGTH } from "@agentflow/shared"

// keeps the route test offline even when real keys sit in .env.local
vi.mock("../../services/generation/providers.js", () => ({ PROVIDERS: [] }))

const { default: app } = await import("../../app.js")
const { prisma } = await import("../../config/db.js")
const { ACCESS_COOKIE } = await import("../../helpers/authCookies.js")
const { signToken } = await import("../../helpers/tokens.js")
const { WORKFLOWS_BASE_PATH } = await import("../../routes/workflow.routes.js")

const EMAIL = `generate-test-${Date.now()}@example.com`
const URL = `${WORKFLOWS_BASE_PATH}/generate`

let cookie = ""

beforeAll(async () => {
    const user = await prisma.user.create({ data: { name: "generate", email: EMAIL, passwordHash: "x" } })
    cookie = `${ACCESS_COOKIE}=${signToken(user, "access")}`
})

afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: EMAIL } })
})

describe("POST /workflows/generate", () => {
    it("returns a rule-based graph when no provider is available", async () => {
        const res = await request(app).post(URL).set("Cookie", cookie).send({ prompt: "post to Discord every morning at 9" })
        expect(res.status).toBe(200)
        expect(res.body.data.source).toBe("rules")
        expect(res.body.data.nodes.map((node: { data: { kind: string } }) => node.data.kind)).toEqual(["scheduleTrigger", "discordMessage"])
    })

    it("returns a graph the save endpoint accepts as ACTIVE", async () => {
        const generated = await request(app).post(URL).set("Cookie", cookie).send({ prompt: "route invoices" })
        const { nodes, edges } = generated.body.data
        const saved = await request(app)
            .post(WORKFLOWS_BASE_PATH)
            .set("Cookie", cookie)
            .send({ name: "Generated", trigger: {}, status: "ACTIVE", nodes, edges })
        expect(saved.status).toBe(201)
    })

    it("rejects a missing, too short or too long prompt", async () => {
        const bodies = [{}, { prompt: "a" }, { prompt: "x".repeat(MAX_PROMPT_LENGTH + 1) }]
        const responses = await Promise.all(bodies.map((body) => request(app).post(URL).set("Cookie", cookie).send(body)))
        expect(responses.map((res) => res.status)).toEqual([400, 400, 400])
    })

    it("needs a signed-in user", async () => {
        const res = await request(app).post(URL).send({ prompt: "post to Discord" })
        expect(res.status).toBe(401)
    })
})
