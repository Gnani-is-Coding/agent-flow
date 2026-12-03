import type { NodeCategory, NodeKind, WorkflowEdge, WorkflowNode } from "@agentflow/shared"

const CONFIG_FOR: Record<NodeCategory, WorkflowNode["data"]["config"]> = {
    trigger: {},
    action: { url: "https://example.com" },
    ai: { prompt: "hi" },
    logic: { expression: "true" },
}

const KIND_FOR: Record<NodeCategory, NodeKind> = { trigger: "manualTrigger", action: "httpRequest", ai: "llmPrompt", logic: "condition" }

export const node = (id: string, type: WorkflowNode["type"] = "action"): WorkflowNode => ({
    id,
    type,
    position: { x: 0, y: 0 },
    data: { kind: KIND_FOR[type], label: id, config: CONFIG_FOR[type] },
})

export const edge = (source: string, target: string): WorkflowEdge => ({ id: `${source}-${target}`, source, target })
