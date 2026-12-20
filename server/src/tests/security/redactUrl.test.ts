import { describe, expect, it } from "vitest"
import { redactUrl } from "../../helpers/redactUrl.js"

describe("redactUrl", () => {
    it("hides the OAuth code and state", () => {
        expect(redactUrl("/api/v1/integrations/discord/callback?code=abc123&state=xyz789")).toBe(
            "/api/v1/integrations/discord/callback?code=[redacted]&state=[redacted]",
        )
    })

    it("keeps other params as they are", () => {
        expect(redactUrl("/api/v1/workflows?page=2&search=discord")).toBe("/api/v1/workflows?page=2&search=discord")
    })

    it("hides a secret param among normal ones", () => {
        expect(redactUrl("/cb?error=access_denied&state=xyz")).toBe("/cb?error=access_denied&state=[redacted]")
    })

    it("leaves urls without a query alone", () => {
        expect(redactUrl("/api/v1/integrations")).toBe("/api/v1/integrations")
    })
})
