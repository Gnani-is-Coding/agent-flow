import { describe, expect, it } from "vitest"
import { edge, node } from "../workflows/graphFixtures.js"
import { sortNodes } from "../../engine/sortNodes.js"

const ids = (nodes: { id: string }[]): string[] => nodes.map((n) => n.id)

describe("sortNodes", () => {
    it("runs a straight chain in edge order, not array order", () => {
        const nodes = [node("C"), node("A", "trigger"), node("B")]
        const edges = [edge("A", "B"), edge("B", "C")]
        expect(ids(sortNodes(nodes, edges))).toEqual(["A", "B", "C"])
    })

    it("runs a node only after all of its inputs", () => {
        const nodes = [node("D"), node("B"), node("A", "trigger"), node("C")]
        const edges = [edge("A", "B"), edge("A", "C"), edge("B", "D"), edge("C", "D")]
        const order = ids(sortNodes(nodes, edges))

        expect(order[0]).toBe("A")
        expect(order.at(-1)).toBe("D")
        expect(order).toHaveLength(4)
    })

    it("includes nodes with no edges", () => {
        const nodes = [node("A", "trigger"), node("B")]
        expect(ids(sortNodes(nodes, [])).sort()).toEqual(["A", "B"])
    })

    it("throws on a cycle", () => {
        const nodes = [node("A", "trigger"), node("B"), node("C")]
        const edges = [edge("A", "B"), edge("B", "C"), edge("C", "B")]
        expect(() => sortNodes(nodes, edges)).toThrow(/cycle/i)
    })
})
