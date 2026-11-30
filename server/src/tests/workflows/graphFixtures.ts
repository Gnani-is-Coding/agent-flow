import type { NodeCategory, NodeKind, WorkflowEdge, WorkflowNode } from "@agentflow/shared"

const KIND_FOR: Record<NodeCategory, NodeKind> = { trigger: "manualTrigger", action: "httpRequest", ai: "llmPrompt", logic: "condition" }

export const node = (id: string, type: WorkflowNode["type"] = "action"): WorkflowNode => ({
    id,
    type,
    position: { x: 0, y: 0 },
    data: { kind: KIND_FOR[type], label: id, config: {} },
})

export const edge = (source: string, target: string): WorkflowEdge => ({ id: `${source}-${target}`, source, target })
