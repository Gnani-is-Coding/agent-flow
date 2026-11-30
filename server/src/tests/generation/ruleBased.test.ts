import { describe, expect, it } from "vitest"
import { z } from "zod"
import { nodeSchema, type GeneratedGraph } from "@agentflow/shared"
import { validateGraph } from "../../helpers/validateGraph.js"
import { buildFromRules } from "../../services/generation/ruleBased.js"

const PROMPTS = [
    "post to Discord every morning at 9",
    "when a webhook is received, call the API and notify me",
    "route invoices",
    "asdf",
]

const kinds = (graph: GeneratedGraph): string[] => graph.nodes.map((node) => node.data.kind)

describe("buildFromRules", () => {
    it("builds a scheduled Discord post", () => {
        const graph = buildFromRules("post to Discord every morning at 9")
        expect(kinds(graph)).toEqual(["scheduleTrigger", "discordMessage"])
        expect(graph.nodes[0]?.data.config.cron).toBe("0 9 * * *")
    })

    it("reads the hour from the prompt, including pm", () => {
        expect(buildFromRules("alert me daily at 6pm").nodes[0]?.data.config.cron).toBe("0 18 * * *")
        expect(buildFromRules("alert me daily").nodes[0]?.data.config.cron).toBe("0 9 * * *")
    })

    it("builds webhook, HTTP request, Discord in that order", () => {
        const graph = buildFromRules("when a webhook is received, call the API and notify me")
        expect(kinds(graph)).toEqual(["webhookTrigger", "httpRequest", "discordMessage"])
    })

    it("returns the invoice routing chain", () => {
        expect(kinds(buildFromRules("route invoices"))).toEqual(["webhookTrigger", "llmPrompt", "condition", "discordMessage"])
    })

    it("falls back to a manual trigger and a Discord message", () => {
        expect(kinds(buildFromRules("asdf"))).toEqual(["manualTrigger", "discordMessage"])
    })

    it.each(PROMPTS)("gives a valid graph for %j", (prompt) => {
        const graph = buildFromRules(prompt)
        expect(graph.source).toBe("rules")
        expect(z.array(nodeSchema).parse(graph.nodes)).toEqual(graph.nodes)
        expect(() => validateGraph(graph.nodes, graph.edges)).not.toThrow()
    })

    it.each(PROMPTS)("connects each neighbour pair in order for %j", (prompt) => {
        const { nodes, edges } = buildFromRules(prompt)
        expect(nodes.map((node) => node.id)).toEqual(nodes.map((_, index) => `node-${index + 1}`))
        expect(edges).toEqual(
            nodes.slice(1).map((node, index) => ({ id: `node-${index + 1}-${node.id}`, source: `node-${index + 1}`, target: node.id })),
        )
    })

    it("fills config from catalog defaults", () => {
        const [, http] = buildFromRules("fetch the api").nodes
        expect(http?.data).toMatchObject({ kind: "httpRequest", label: "HTTP request", config: { method: "GET" } })
    })

    it("gives the same graph for the same prompt", () => {
        expect(buildFromRules("post to Discord every morning at 9")).toEqual(buildFromRules("post to Discord every morning at 9"))
    })

    it("ignores case and extra spaces", () => {
        expect(buildFromRules("  POST to   DISCORD every MORNING at 9  ")).toEqual(buildFromRules("post to discord every morning at 9"))
    })
})
