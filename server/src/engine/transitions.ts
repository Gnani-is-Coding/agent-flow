import type { ExecutionStatus } from "@agentflow/shared"
import { prisma } from "../config/db.js"
import { emitExecutionStatus } from "../config/socket.js"
import type { Prisma } from "../generated/prisma/client.js"
import { notification } from "../services/notification.service.js"

// allowed to move to RUNNING (PENDING, RETRYING,PAUSED)
const ALLOWED_MOVES: Record<ExecutionStatus, readonly ExecutionStatus[]> = {
    PENDING: ["RUNNING", "FAILED", "CANCELLED"],
    RUNNING: ["COMPLETED", "FAILED", "RETRYING", "PAUSED", "CANCELLED"],
    RETRYING: ["RUNNING", "FAILED", "CANCELLED"],
    PAUSED: ["RUNNING", "CANCELLED"],
    COMPLETED: [],
    FAILED: [],
    CANCELLED: [],
}

export function statusesThatCanMoveTo(to: ExecutionStatus): ExecutionStatus[] {
    return (Object.keys(ALLOWED_MOVES) as ExecutionStatus[]).filter((from) => ALLOWED_MOVES[from].includes(to))
}

// status check and write in one query, so a pause can't slip in between them
// If RUNNING Then it can be only in pending, retrying, paused.
// READ and WRITE are happening in a single query.
 
export async function moveStatus(
    id: string,
    to: ExecutionStatus,
    data: Prisma.ExecutionUpdateManyMutationInput = {},
): Promise<boolean> {
    const { count } = await prisma.execution.updateMany({
        where: { id, status: { in: statusesThatCanMoveTo(to) } },
        data: { ...data, status: to },
    })
    if (count !== 1) return false
    const { workflow } = await prisma.execution.findUniqueOrThrow({ where: { id }, select: { workflow: { select: { userId: true } } } })
    emitExecutionStatus(id, to, workflow.userId)
    // a notification that can't be saved must not change how the run ended
    await notification.notifyRunEnded(id).catch((e: unknown) => process.emitWarning(`Notification for execution ${id} failed: ${String(e)}`))
    return true
}
