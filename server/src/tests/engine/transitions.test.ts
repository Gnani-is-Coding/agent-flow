import { describe, expect, it } from "vitest"
import { statusesThatCanMoveTo } from "../../engine/transitions.js"

describe("statusesThatCanMoveTo", () => {
    it("only lets a paused run resume", () => {
        expect(statusesThatCanMoveTo("RUNNING").sort()).toEqual(["PAUSED", "PENDING", "RETRYING"])
    })

    it("never moves a finished run", () => {
        for (const to of ["RUNNING", "PAUSED", "CANCELLED"] as const) {
            expect(statusesThatCanMoveTo(to)).not.toContain("COMPLETED")
            expect(statusesThatCanMoveTo(to)).not.toContain("CANCELLED")
            expect(statusesThatCanMoveTo(to)).not.toContain("FAILED")
        }
    })
})
