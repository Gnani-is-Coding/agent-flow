import { z } from "zod"
import type { ExecutionEventPayload, ExecutionStatus } from "./executions.js"

export const NODE_RUN_STATES = ["waiting", "running", "retrying", "done", "failed", "skipped"] as const
export type NodeRunState = (typeof NODE_RUN_STATES)[number]

export interface NodeRunInfo {
    state: NodeRunState
    attempts: number
    output?: unknown
    error?: string
}

export type NodeLog = Pick<ExecutionEventPayload, "nodeId" | "eventType" | "message" | "metadata">

const planMetadataSchema = z.object({ order: z.array(z.string()) })
const FAILURE_EVENTS: readonly string[] = ["ESCALATED", "NODE_FAILED"]
const ENDED_STATUSES: readonly ExecutionStatus[] = ["COMPLETED", "FAILED", "CANCELLED"]

export function planOrder(logs: Pick<ExecutionEventPayload, "eventType" | "metadata">[], fallbackNodeIds: string[]): string[] {
    const plan = logs.find((log) => log.eventType === "PLAN_CREATED")
    const parsed = planMetadataSchema.safeParse(plan?.metadata)
    return parsed.success ? parsed.data.order : fallbackNodeIds
}

function settledState(own: NodeLog[]): NodeRunState | undefined {
    if (own.some((log) => log.eventType === "NODE_COMPLETED")) return "done"
    if (own.some((log) => FAILURE_EVENTS.includes(log.eventType))) return "failed"
    return undefined
}

function outcome(own: NodeLog[], state: NodeRunState): Pick<NodeRunInfo, "output" | "error"> {
    if (state === "done") return { output: own.filter((log) => log.eventType === "NODE_COMPLETED").at(-1)?.metadata }
    if (state === "failed") return { error: own.filter((log) => FAILURE_EVENTS.includes(log.eventType)).at(-1)?.message }
    return {}
}

export function nodeStates(order: string[], logs: NodeLog[], status: ExecutionStatus): Record<string, NodeRunInfo> {
    const ended = ENDED_STATUSES.includes(status)
    const activeState: NodeRunState = status === "RUNNING" ? "running" : status === "RETRYING" ? "retrying" : ended ? "skipped" : "waiting"
    const restState: NodeRunState = ended ? "skipped" : "waiting"
    const states: Record<string, NodeRunInfo> = {}
    let activeClaimed = false

    for (const nodeId of order) {
        const own = logs.filter((log) => log.nodeId === nodeId)
        const settled = settledState(own)
        let state: NodeRunState = restState
        if (settled) state = settled
        else if (!activeClaimed) {
            state = activeState
            activeClaimed = true
        }

        const started = own.length > 0 || state === "running" || state === "retrying"
        const retries = own.filter((log) => log.eventType === "NODE_RETRYING").length
        states[nodeId] = { state, attempts: started ? retries + 1 : 0, ...outcome(own, state) }
    }

    return states
}
