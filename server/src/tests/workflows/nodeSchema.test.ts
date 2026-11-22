import { describe, expect, it } from "vitest"
import { nodeSchema } from "../../types/workflow.types.js"
import { node } from "./graphFixtures.js"

describe("nodeSchema", () => {
    it("accepts a node the canvas produces and strips React Flow UI fields", () => {
        const parsed = nodeSchema.parse({ ...node("A", "trigger"), selected: true, measured: { width: 208, height: 60 } })
        expect(parsed).toEqual(node("A", "trigger"))
    })

    it("rejects a type outside the node categories", () => {
        expect(nodeSchema.safeParse({ ...node("A"), type: "banana" }).success).toBe(false)
    })

    it("rejects data without kind, label and config", () => {
        expect(nodeSchema.safeParse({ ...node("A"), data: {} }).success).toBe(false)
    })

    it("rejects config values that are not string or number", () => {
        const bad = { ...node("A"), data: { ...node("A").data, config: { nested: { x: 1 } } } }
        expect(nodeSchema.safeParse(bad).success).toBe(false)
    })
})
