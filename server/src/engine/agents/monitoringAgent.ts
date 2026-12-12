import type { ExecutionEvent } from "@agentflow/shared"
import { prisma } from "../../config/db.js"
import { emitExecutionEvent } from "../../config/socket.js"
import type { Prisma } from "../../generated/prisma/client.js"
import type { AgentType, LogLevel } from "../../generated/prisma/enums.js"

export interface LogEntry {
    nodeId?: string
    eventType: ExecutionEvent
    message: string
    metadata?: Prisma.InputJsonValue
}

export function levelFor(event: ExecutionEvent): LogLevel {
    switch (event) {
        case "PLAN_CREATED":
            return "INFO"
        case "NODE_COMPLETED":
            return "SUCCESS"
        case "NODE_RETRYING":
        case "RUN_STOPPED":
            return "WARNING"
        case "NODE_FAILED":
        case "ESCALATED":
            return "ERROR"
        default: {
            const unhandled: never = event
            throw new Error(`Unhandled event: ${String(unhandled)}`)
        }
    }
}

export async function record(executionId: string, agent: AgentType, entry: LogEntry): Promise<void> {
    const log = await prisma.executionLog.create({ data: { ...entry, executionId, agent, level: levelFor(entry.eventType) } })
    emitExecutionEvent(log)
}
