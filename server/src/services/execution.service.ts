import type { ExecuteWorkflowPayload, ExecutionStatus, ListExecutionsQuery, Paginated } from "@agentflow/shared"
import { prisma } from "../config/db.js"
import { HttpError } from "../helpers/errorHelpers.js"
import { validateGraph } from "../helpers/validateGraph.js"
import { runExecution } from "../engine/runExecution.js"
import { moveStatus } from "../engine/transitions.js"
import { snapshotSchema } from "@agentflow/shared"
import type { Execution, ExecutionLog } from "../generated/prisma/client.js"
import { workflow } from "./workflow.service.js"

const NOT_FOUND = "Execution not found"

function startInBackground(id: string): void {
    // runExecution records its own failures; this only fires if the database itself is unreachable
    runExecution(id).catch((e: unknown) => process.emitWarning(`Execution ${id} crashed: ${String(e)}`))
}

async function start(userId: string, workflowId: string, { input }: ExecuteWorkflowPayload): Promise<Execution> {
    const { nodes, edges, version } = await workflow.getById(userId, workflowId)
    const snapshot = snapshotSchema.parse({ nodes, edges })
    validateGraph(snapshot.nodes, snapshot.edges)

    const [execution] = await prisma.$transaction([
        prisma.execution.create({ data: { workflowId, workflowVersion: version, snapshot, input: input ?? undefined } }),
        prisma.workflow.update({ where: { id: workflowId }, data: { lastRunAt: new Date() } }),
    ])
    startInBackground(execution.id)
    return execution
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
    // ponytail: a resume while the paused node is still finishing starts a second runner; M12's queue allows one per execution
    startInBackground(id)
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
}
