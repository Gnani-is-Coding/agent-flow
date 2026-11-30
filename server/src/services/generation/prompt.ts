import { NODE_CATALOG } from "@agentflow/shared"
import type { DraftEdge, DraftNode } from "./graph.js"

interface Example {
    request: string
    reply: { nodes: DraftNode[]; edges: DraftEdge[] }
}

const EXAMPLE: Example = {
    request: "every morning at 9 fetch https://example.com/orders, summarize them and post the summary to Discord",
    reply: {
        nodes: [
            { id: "n1", kind: "scheduleTrigger", config: { cron: "0 9 * * *" } },
            { id: "n2", kind: "httpRequest", config: { url: "https://example.com/orders", method: "GET" } },
            { id: "n3", kind: "llmPrompt", config: { prompt: "Summarize these orders in three bullet points." } },
            { id: "n4", kind: "discordMessage", config: { message: "Daily order summary" } },
        ],
        edges: [
            { source: "n1", target: "n2" },
            { source: "n2", target: "n3" },
            { source: "n3", target: "n4" },
        ],
    },
}

const catalogLines = Object.entries(NODE_CATALOG).map(([kind, entry]) => {
    const fields = entry.fields.map((field) => `${field.key} (${field.type}${"required" in field && field.required ? ", required" : ""})`)
    return `- ${kind} [${entry.category}]: ${entry.description}. config: ${fields.join(", ") || "none"}`
})

export const SYSTEM_PROMPT = `You turn an automation request into a workflow graph.

Allowed node kinds (use only these):
${catalogLines.join("\n")}

Rules:
- Exactly one node with a [trigger] kind, and it has no incoming edge.
- Edges run from the trigger towards the last step. No cycles.
- Node ids are short and unique: n1, n2, ...
- config uses only the keys listed for that kind; values are strings or numbers.
- Leave out a config value you cannot infer, such as a secret URL.

Reply with one JSON object and nothing else, in this shape:
{"nodes":[{"id":"n1","kind":"<kind>","config":{}}],"edges":[{"source":"n1","target":"n2"}]}

Example request: ${EXAMPLE.request}
Example reply: ${JSON.stringify(EXAMPLE.reply)}`
