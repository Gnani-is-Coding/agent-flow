import { z } from "zod"
import { NODE_KINDS } from "@agentflow/shared"
import { toGraph, type Graph } from "./graph.js"

const MAX_NODES = 20

const draftSchema = z.object({
    nodes: z
        .array(
            z.object({
                id: z.string().trim().min(1),
                kind: z.enum(NODE_KINDS),
                config: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
            }),
        )
        .min(2)
        .max(MAX_NODES),
    edges: z.array(z.object({ source: z.string(), target: z.string() })),
})

// models often wrap the JSON in prose or a code fence
export function parseReply(reply: string): Graph {
    const start = reply.indexOf("{")
    const end = reply.lastIndexOf("}")
    if (start === -1 || end <= start) throw new Error("Reply holds no JSON object")

    const { nodes, edges } = draftSchema.parse(JSON.parse(reply.slice(start, end + 1)))
    return toGraph(
        nodes.map(({ config, ...node }) => (config ? { ...node, config } : node)),
        edges,
    )
}
