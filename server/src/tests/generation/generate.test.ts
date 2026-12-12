import { describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { nodeSchema, type GenerationSource } from "@agentflow/shared"
import { validateGraph } from "../../helpers/validateGraph.js"
import { generateWorkflow } from "../../services/generation/generate.js"
import type { Provider } from "../../services/generation/providers.js"

const PROMPT = "post to Discord every morning at 9"

const DRAFT = {
    nodes: [
        { id: "a", kind: "webhookTrigger", config: { path: "/orders" } },
        { id: "b", kind: "httpRequest", config: { url: "https://example.com", madeUp: "x" } },
        { id: "c", kind: "llmPrompt", config: { prompt: "Summarize the order" } },
        { id: "d", kind: "discordMessage" },
    ],
    edges: [
        { source: "a", target: "b" },
        { source: "a", target: "c" },
        { source: "b", target: "d" },
        { source: "c", target: "d" },
    ],
}

function provider(source: GenerationSource, reply: string | Error, isConfigured = true): Provider {
    const complete = reply instanceof Error ? vi.fn().mockRejectedValue(reply) : vi.fn().mockResolvedValue(reply)
    return { source, isConfigured, complete }
}

describe("generateWorkflow", () => {
    it("uses the rules when no provider is configured", async () => {
        const idle = provider("openrouter", JSON.stringify(DRAFT), false)
        const graph = await generateWorkflow(PROMPT, [idle])
        expect(graph.source).toBe("rules")
        expect(idle.complete).not.toHaveBeenCalled()
    })

    it("turns a valid model reply into a full graph", async () => {
        const graph = await generateWorkflow(PROMPT, [provider("openrouter", JSON.stringify(DRAFT))])
        expect(graph.source).toBe("openrouter")
        expect(z.array(nodeSchema).parse(graph.nodes)).toEqual(graph.nodes)
        expect(() => validateGraph(graph.nodes, graph.edges)).not.toThrow()
        expect(graph.nodes.map((node) => [node.id, node.type, node.data.label])).toEqual([
            ["a", "trigger", "Webhook"],
            ["b", "action", "HTTP request"],
            ["c", "ai", "LLM prompt"],
            ["d", "action", "Discord message"],
        ])
    })

    it("keeps catalog defaults and drops config keys the catalog does not know", async () => {
        const graph = await generateWorkflow(PROMPT, [provider("openrouter", JSON.stringify(DRAFT))])
        expect(graph.nodes[1]?.data.config).toEqual({ url: "https://example.com", method: "GET" })
    })

    it("lays nodes out by distance from the trigger", async () => {
        const graph = await generateWorkflow(PROMPT, [provider("openrouter", JSON.stringify(DRAFT))])
        const [a, b, c, d] = graph.nodes.map((node) => node.position)
        expect(a).toEqual({ x: 0, y: 0 })
        expect([b?.x, c?.x]).toEqual([260, 260])
        expect(b?.y).not.toBe(c?.y)
        expect(d?.x).toBe(520)
    })

    it("reads JSON wrapped in a code fence", async () => {
        const fenced = "Here you go:\n```json\n" + JSON.stringify(DRAFT) + "\n```"
        expect((await generateWorkflow(PROMPT, [provider("openrouter", fenced)])).source).toBe("openrouter")
    })

    it("falls back to the next provider when the first one fails", async () => {
        const graph = await generateWorkflow(PROMPT, [
            provider("openrouter", new Error("503")),
            provider("gemini", JSON.stringify(DRAFT)),
        ])
        expect(graph.source).toBe("gemini")
    })

    it("sends the error back to the same provider when its reply is invalid", async () => {
        const complete = vi.fn().mockResolvedValueOnce("Sure! Here is a plan.").mockResolvedValueOnce(JSON.stringify(DRAFT))
        const graph = await generateWorkflow(PROMPT, [{ source: "openrouter", isConfigured: true, complete }, provider("gemini", JSON.stringify(DRAFT))])
        expect(graph.source).toBe("openrouter")
        expect(complete).toHaveBeenCalledTimes(2)
        expect(complete.mock.calls[1]?.[1]).toContain("Reply holds no JSON object")
    })

    it("moves to the next provider after two invalid replies from one", async () => {
        const stubborn = provider("openrouter", "Sure! Here is a plan.")
        const graph = await generateWorkflow(PROMPT, [stubborn, provider("gemini", JSON.stringify(DRAFT))])
        expect(graph.source).toBe("gemini")
        expect(stubborn.complete).toHaveBeenCalledTimes(2)
    })

    it.each([
        ["text that is not JSON", "Sure! I would add a trigger and then a message."],
        ["a kind outside the catalog", JSON.stringify({ ...DRAFT, nodes: [...DRAFT.nodes, { id: "e", kind: "sendFax" }] })],
        ["a cycle", JSON.stringify({ ...DRAFT, edges: [...DRAFT.edges, { source: "d", target: "b" }] })],
        ["two triggers", JSON.stringify({ ...DRAFT, nodes: [...DRAFT.nodes, { id: "e", kind: "manualTrigger" }] })],
        ["an edge to a missing node", JSON.stringify({ ...DRAFT, edges: [{ source: "a", target: "zzz" }] })],
        ["duplicate node ids", JSON.stringify({ ...DRAFT, nodes: [...DRAFT.nodes, { id: "d", kind: "delay" }] })],
    ])("falls back to the rules when the model returns %s", async (_label, reply) => {
        const graph = await generateWorkflow(PROMPT, [provider("openrouter", reply), provider("gemini", reply)])
        expect(graph.source).toBe("rules")
        expect(graph.nodes.map((node) => node.data.kind)).toEqual(["scheduleTrigger", "discordMessage"])
    })
})
