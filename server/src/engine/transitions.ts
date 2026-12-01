import type { ExecutionStatus } from "@agentflow/shared"
import { prisma } from "../config/db.js"
import type { Prisma } from "../generated/prisma/client.js"

const NEXT: Record<ExecutionStatus, readonly ExecutionStatus[]> = {
    PENDING: ["RUNNING", "CANCELLED"],
    RUNNING: ["COMPLETED", "FAILED", "RETRYING", "PAUSED", "CANCELLED"],
    RETRYING: ["RUNNING", "FAILED", "CANCELLED"],
    PAUSED: ["RUNNING", "CANCELLED"],
    COMPLETED: [],
    FAILED: [],
    CANCELLED: [],
}

export function sourcesOf(to: ExecutionStatus): ExecutionStatus[] {
    return (Object.keys(NEXT) as ExecutionStatus[]).filter((from) => NEXT[from].includes(to))
}

// status check and write in one query, so a pause can't slip in between them
export async function moveStatus(
    id: string,
    to: ExecutionStatus,
    data: Prisma.ExecutionUpdateManyMutationInput = {},
): Promise<boolean> {
    const { count } = await prisma.execution.updateMany({
        where: { id, status: { in: sourcesOf(to) } },
        data: { ...data, status: to },
    })
    return count === 1
}
