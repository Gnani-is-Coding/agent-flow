import type { Role, WorkflowStatus } from "./constants.js"
import type { WorkflowEdge, WorkflowNode } from "./workflow.js"

export interface ApiSuccess<T> {
    success: true
    data: T
}

export interface Paginated<T> {
    items: T[]
    page: number
    limit: number
    total: number
    totalPages: number
}

export interface User {
    id: string
    name: string
    email: string
    role: Role
    createdAt: string
}

// dates are ISO strings: this is the JSON the API sends, not the database row
export interface WorkflowMeta {
    id: string
    name: string
    description: string | null
    status: WorkflowStatus
    version: number
    tags: string[]
    createdAt: string
    updatedAt: string
}

export interface WorkflowRecord extends WorkflowMeta {
    nodes: WorkflowNode[]
    edges: WorkflowEdge[]
}

export interface WorkflowDashboard {
    total: number
    byStatus: Record<WorkflowStatus, number>
    executions: { total: number; successRate: number }
}
