import { describe, expect, it } from "vitest"
import request from "supertest"
import app from "../../app.js"
import { env } from "../../config/env.js"

describe("CORS", () => {
    it("says plainly when an origin isn't allowed, instead of a generic 500", async () => {
        const res = await request(app).get("/api/health-check").set("Origin", "https://not-allowed.example.com")
        expect(res.status).toBe(403)
        expect(res.body.message).toBe("Origin https://not-allowed.example.com is not allowed to call this API. Add it to ALLOWED_ORIGINS on the server.")
    })

    it("lets an allowed origin through", async () => {
        const [allowed = ""] = env.ALLOWED_ORIGINS
        const res = await request(app).get("/api/health-check").set("Origin", allowed)
        expect(res.status).toBe(200)
        expect(res.headers["access-control-allow-origin"]).toBe(allowed)
    })
})
