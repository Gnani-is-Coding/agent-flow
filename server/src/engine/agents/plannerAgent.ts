import type { WorkflowEdge, WorkflowNode } from "@agentflow/shared";
import { sortNodes } from "../sortNodes.js";

const UNCONNECTED_PENALTY = 0.2

export interface Plan {
    order: WorkflowNode[]
    confidence: number
}

export function plan(nodes: WorkflowNode[], edges: WorkflowEdge[]): Plan {
    const order = sortNodes(nodes, edges)
    const connectedIds = new Set(edges.flatMap(({ source, target }) => [source, target]))
    const unconnectedCount = nodes.filter((node) => !connectedIds.has(node.id)).length
    const confidence = 1 - unconnectedCount * UNCONNECTED_PENALTY

    return { order, confidence: Math.min(Math.max(confidence, 0), 1) }
}
