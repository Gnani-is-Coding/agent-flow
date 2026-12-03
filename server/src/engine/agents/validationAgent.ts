import { NODE_CATALOG, type ConfigField, type WorkflowNode } from "@agentflow/shared"
import { AgentError } from "./recoveryAgent.js"

export function missingFields(node: WorkflowNode): string[] {
    const { kind, config } = node.data
    const fields: readonly ConfigField[] = NODE_CATALOG[kind].fields
    return fields.filter((field) => field.required && (config[field.key] ?? "") === "").map((field) => field.key)
}

export function validate(node: WorkflowNode): void {
    const missing = missingFields(node)
    if (missing.length > 0) {
        throw new AgentError("MISSING_FIELDS", `${node.data.label} missing: ${missing.join(", ")}`)
    }
}
