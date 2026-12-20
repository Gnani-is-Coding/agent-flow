import { z } from "zod"
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, edgeSchema, nodeSchema } from "./workflow.js"

export const EXECUTION_STATUSES = ["PENDING", "RUNNING", "COMPLETED", "FAILED", "RETRYING", "PAUSED", "CANCELLED"] as const
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number]

export const EXECUTION_EVENTS = ["PLAN_CREATED", "NODE_COMPLETED", "NODE_FAILED", "NODE_RETRYING", "ESCALATED", "RUN_STOPPED"] as const
export type ExecutionEvent = (typeof EXECUTION_EVENTS)[number]

export const snapshotSchema = z.object({
    nodes: z.array(nodeSchema),
    edges: z.array(edgeSchema),
})

export const executeWorkflowSchema = z.object({
    input: z.json().optional(),
})

export const listExecutionsQuerySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
    status: z.enum(EXECUTION_STATUSES).optional(),
    workflowId: z.uuid().optional(),
})

export type WorkflowSnapshot = z.infer<typeof snapshotSchema>
export type ExecuteWorkflowPayload = z.infer<typeof executeWorkflowSchema>
export type ListExecutionsQuery = z.infer<typeof listExecutionsQuerySchema>

export const SOCKET_EVENTS = {
    watchExecution: "execution:watch",
    executionEvent: "execution:event",
    executionStatus: "execution:status",
} as const

export interface WatchReply {
    ok: boolean
    error?: string
}

export interface ExecutionEventPayload {
    id: string
    executionId: string
    nodeId: string | null
    agent: string
    level: string
    eventType: string
    message: string
    metadata: unknown
    createdAt: string
}

export interface ExecutionStatusPayload {
    executionId: string
    status: ExecutionStatus
}

// dates are ISO strings: this is the JSON the API sends, not the database row
export interface ExecutionRecord {
    id: string
    workflowId: string
    status: ExecutionStatus
    retryCount: number
    createdAt: string
    startedAt: string | null
    finishedAt: string | null
}

export interface ExecutionDetail extends ExecutionRecord {
    snapshot: WorkflowSnapshot
    error: unknown
    currentNodeId: string | null
}

export interface ExecutionListItem extends ExecutionRecord {
    workflow: { name: string }
}
