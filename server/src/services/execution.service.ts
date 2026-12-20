import type { ExecuteWorkflowPayload, ExecutionStatus, ListExecutionsQuery, Paginated } from "@agentflow/shared"
import { prisma } from "../config/db.js"
import { env } from "../config/env.js"
import { HttpError } from "../helpers/errorHelpers.js"
import { validateGraph } from "../helpers/validateGraph.js"
import { runExecution } from "../engine/runExecution.js"
import { moveStatus } from "../engine/transitions.js"
import { executeWorkflowSchema, snapshotSchema } from "@agentflow/shared"
import type { Execution, ExecutionLog } from "../generated/prisma/client.js"
import { createExecutionQueue } from "../queue/executionQueue.js"
import { workflow } from "./workflow.service.js"

const NOT_FOUND = "Execution not found"

const QUEUE_DOWN = "Runs can't be started right now, try again shortly"
export const LOST_IN_RESTART = "The server restarted during this run, retry it"
const UNFINISHED: ExecutionStatus[] = ["PENDING", "RUNNING", "RETRYING"]

const queue = createExecutionQueue({ redisUrl: env.REDIS_URL, run: (id) => runExecution(id) })

// on failure, undo the status change so the run isn't left waiting for a job that was never added
async function enqueueOrUndo(id: string, undo: () => Promise<unknown>): Promise<void> {
    try {
        await queue.enqueue(id)
    } catch (e: unknown) {
        process.emitWarning(`Enqueueing execution ${id} failed: ${String(e)}`)
        await undo()
        throw new HttpError(503, QUEUE_DOWN)
    }
}

async function start(userId: string, workflowId: string, { input }: ExecuteWorkflowPayload): Promise<Execution> {
    const { nodes, edges, version } = await workflow.getById(userId, workflowId)
    const snapshot = snapshotSchema.parse({ nodes, edges })
    validateGraph(snapshot.nodes, snapshot.edges)

    const [execution] = await prisma.$transaction([
        prisma.execution.create({ data: { workflowId, workflowVersion: version, snapshot, input: input ?? undefined } }),
        prisma.workflow.update({ where: { id: workflowId }, data: { lastRunAt: new Date() } }),
    ])
    await enqueueOrUndo(execution.id, () => moveStatus(execution.id, "CANCELLED", { error: { message: QUEUE_DOWN }, finishedAt: new Date() }))
    return execution
}

// a rerun of the workflow's current version, so fixes made in the editor apply
async function retry(userId: string, id: string): Promise<Execution> {
    const { workflowId, input } = await getById(userId, id)
    return start(userId, workflowId, executeWorkflowSchema.parse({ input: input ?? undefined }))
}

// on boot: an unfinished run with no job behind it would stay RUNNING forever
async function failLostRuns(): Promise<number> {
    const [unfinished, queued] = await Promise.all([
        prisma.execution.findMany({ where: { status: { in: UNFINISHED } }, select: { id: true } }),
        queue.queuedExecutionIds(),
    ])
    const lost = unfinished.filter(({ id }) => !queued.has(id))
    const results = await Promise.all(
        lost.map(({ id }) => moveStatus(id, "FAILED", { error: { message: LOST_IN_RESTART }, currentNodeId: null, finishedAt: new Date() })),
    )
    return results.filter(Boolean).length
}

type ListedExecution = Execution & { workflow: { name: string } }

async function list(userId: string, { page, limit, status, workflowId }: ListExecutionsQuery): Promise<Paginated<ListedExecution>> {
    const where = { workflow: { userId }, ...(status && { status }), ...(workflowId && { workflowId }) }
    const [items, total] = await Promise.all([
        prisma.execution.findMany({
            where,
            include: { workflow: { select: { name: true } } },
            orderBy: { createdAt: "desc" },
            skip: (page - 1) * limit,
            take: limit,
        }),
        prisma.execution.count({ where }),
    ])
    return { items, page, limit, total, totalPages: Math.ceil(total / limit) }
}

async function getById(userId: string, id: string): Promise<Execution> {
    const execution = await prisma.execution.findFirst({ where: { id, workflow: { userId } } })
    if (!execution) throw new HttpError(404, NOT_FOUND)
    return execution
}

async function timeline(userId: string, id: string): Promise<ExecutionLog[]> {
    await getById(userId, id)
    return prisma.executionLog.findMany({ where: { executionId: id }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] })
}

async function move(userId: string, id: string, to: ExecutionStatus): Promise<Execution> {
    const { status } = await getById(userId, id)
    const extra = to === "CANCELLED" ? { finishedAt: new Date() } : {}
    if (!(await moveStatus(id, to, extra))) throw new HttpError(409, `Can't move a ${status} execution to ${to}`)
    return getById(userId, id)
}

const pause = (userId: string, id: string): Promise<Execution> => move(userId, id, "PAUSED")
const cancel = (userId: string, id: string): Promise<Execution> => move(userId, id, "CANCELLED")

async function resume(userId: string, id: string): Promise<Execution> {
    const execution = await move(userId, id, "RUNNING")
    await enqueueOrUndo(id, () => moveStatus(id, "PAUSED"))
    return execution
}

export const execution = {
    start,
    list,
    getById,
    timeline,
    pause,
    resume,
    cancel,
    retry,
    failLostRuns,
}
