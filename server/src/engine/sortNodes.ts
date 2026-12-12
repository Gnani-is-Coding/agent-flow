import { HttpError } from "../helpers/errorHelpers.js"
import type { WorkflowEdge, WorkflowNode } from "@agentflow/shared"

// Kahn's algo
export function sortNodes(nodes: WorkflowNode[], edges: WorkflowEdge[]): WorkflowNode[] {
    const waitingOn = new Map(nodes.map((node) => [node.id, 0]))
    const next = new Map<string, string[]>()
    for (const { source, target } of edges) {
        waitingOn.set(target, (waitingOn.get(target) ?? 0) + 1)
        next.set(source, [...(next.get(source) ?? []), target])
    }

    const queue = [...waitingOn].filter(([, count]) => count === 0).map(([id]) => id)
    const order: string[] = []
    while (queue.length > 0) {
        const id = queue.shift()!
        order.push(id)
        for (const target of next.get(id) ?? []) {
            const remaining = waitingOn.get(target)! - 1
            waitingOn.set(target, remaining)
            if (remaining === 0) queue.push(target)
        }
    }

    if (order.length !== nodes.length) throw new HttpError(400, "Workflow has a cycle")

    const byId = new Map(nodes.map((node) => [node.id, node]))
    return order.map((id) => byId.get(id)!)
}
