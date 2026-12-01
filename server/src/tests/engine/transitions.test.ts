import { describe, expect, it } from "vitest"
import { sourcesOf } from "../../engine/transitions.js"

describe("sourcesOf", () => {
    it("only lets a paused run resume", () => {
        expect(sourcesOf("RUNNING").sort()).toEqual(["PAUSED", "PENDING", "RETRYING"])
    })

    it("never moves a finished run", () => {
        for (const to of ["RUNNING", "PAUSED", "CANCELLED"] as const) {
            expect(sourcesOf(to)).not.toContain("COMPLETED")
            expect(sourcesOf(to)).not.toContain("CANCELLED")
            expect(sourcesOf(to)).not.toContain("FAILED")
        }
    })
})
