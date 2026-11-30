export const ROLES = ["ADMIN", "OPERATOR"] as const
export type Role = (typeof ROLES)[number]

export const WORKFLOW_STATUSES = ["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"] as const
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number]
