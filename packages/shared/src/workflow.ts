import { z } from "zod"
import { WORKFLOW_STATUSES } from "./constants.js"
import { NODE_CATALOG, NODE_CATEGORIES, NODE_KINDS } from "./nodeCatalog.js"

export const MAX_PAGE_SIZE = 50
export const DEFAULT_PAGE_SIZE = 10
export const SORT_FIELDS = ["name", "createdAt", "updatedAt"] as const
export const SORT_ORDERS = ["asc", "desc"] as const
export const MAX_WORKFLOW_NAME_LENGTH = 100

const idSchema = z.string().trim().min(1)

export const nodeSchema = z
    .object({
        id: idSchema,
        type: z.enum(NODE_CATEGORIES),
        position: z.object({ x: z.number(), y: z.number() }),
        data: z.object({
            kind: z.enum(NODE_KINDS),
            label: z.string().trim().min(1).max(100),
            config: z.record(z.string(), z.union([z.string(), z.number()])),
        }),
    })
    .refine((node) => NODE_CATALOG[node.data.kind].category === node.type, {
        path: ["type"],
        error: "Node type does not match the category of its kind",
    })

export const edgeSchema = z.object({
    id: idSchema,
    source: idSchema,
    target: idSchema,
})

const workflowFields = z.object({
    name: z.string().trim().min(1).max(MAX_WORKFLOW_NAME_LENGTH),
    description: z.string().trim().max(500).optional(),
    status: z.enum(WORKFLOW_STATUSES),
    trigger: z.record(z.string(), z.json()),
    nodes: z.array(nodeSchema),
    edges: z.array(edgeSchema),
    tags: z.array(z.string().trim().min(1).max(30)).max(20),
})

export const createWorkflowSchema = workflowFields.extend({
    status: workflowFields.shape.status.optional(),
    tags: workflowFields.shape.tags.default([]),
})

// no defaults here: a missing field must leave the stored value alone
export const updateWorkflowSchema = workflowFields.partial().extend({
    status: workflowFields.shape.status,
    version: z.number().int().positive(),
})

export const listQuerySchema = z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
    status: z.enum(WORKFLOW_STATUSES).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sort: z.enum(SORT_FIELDS).default("updatedAt"),
    order: z.enum(SORT_ORDERS).default("desc"),
})

export type WorkflowNode = z.infer<typeof nodeSchema>
export type WorkflowEdge = z.infer<typeof edgeSchema>
export type CreateWorkflowPayload = z.infer<typeof createWorkflowSchema>
export type UpdateWorkflowPayload = z.infer<typeof updateWorkflowSchema>
export type ListWorkflowsQuery = z.infer<typeof listQuerySchema>

export const GENERATION_SOURCES = ["rules", "openrouter", "gemini"] as const
export type GenerationSource = (typeof GENERATION_SOURCES)[number]

export interface GeneratedGraph {
    nodes: WorkflowNode[]
    edges: WorkflowEdge[]
    source: GenerationSource
}

export const MAX_PROMPT_LENGTH = 1000

export const generateWorkflowSchema = z.object({
    prompt: z.string().trim().min(3).max(MAX_PROMPT_LENGTH),
})

export type GenerateWorkflowPayload = z.infer<typeof generateWorkflowSchema>
