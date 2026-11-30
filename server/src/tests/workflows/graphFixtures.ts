import type { WorkflowEdge, WorkflowNode } from "../../types/workflow.types.js"

export const node = (id: string, type: WorkflowNode["type"] = "action"): WorkflowNode => ({
    id,
    type,
    position: { x: 0, y: 0 },
    data: { kind: type === "trigger" ? "manualTrigger" : "httpRequest", label: id, config: {} },
})

export const edge = (source: string, target: string): WorkflowEdge => ({ id: `${source}-${target}`, source, target })
