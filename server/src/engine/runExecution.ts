import { snapshotSchema, type ExecutionEvent, type WorkflowNode } from "@agentflow/shared"
import { prisma } from "../config/db.js"
import { Prisma } from "../generated/prisma/client.js"
import { execute, type HandlerMap } from "./agents/executionAgent.js"
import { record } from "./agents/monitoringAgent.js"
import { plan } from "./agents/plannerAgent.js"
import { classifyError, decide } from "./agents/recoveryAgent.js"
import { validate } from "./agents/validationAgent.js"
import { handlers, type NodeContext, type NodeOutput } from "./handlers.js"
import { moveStatus } from "./transitions.js"

export type Engine = "langgraph" | "hand-rolled"

export interface OrchestratorDeps {
    handlers: HandlerMap
    sleep: (ms: number) => Promise<void>
    random: () => number
    engine?: Engine
}

export interface StartingPoint {
    userId: string
    order: WorkflowNode[]
    index: number
    input: Prisma.JsonValue
}

type Runner = (executionId: string, deps: OrchestratorDeps) => Promise<void>

const defaultDeps: OrchestratorDeps = {
    handlers,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    random: Math.random,
}

export async function isStillRunning(id: string): Promise<boolean> {
    const { status } = await prisma.execution.findUniqueOrThrow({ where: { id }, select: { status: true } })
    return status === "RUNNING"
}

// a node logged as completed already ran before a pause, so resume skips it
export async function completedOutputs(executionId: string): Promise<Map<string, Prisma.JsonValue>> {
    const logs = await prisma.executionLog.findMany({
        where: { executionId, eventType: "NODE_COMPLETED" satisfies ExecutionEvent },
        select: { nodeId: true, metadata: true },
    })
    return new Map(logs.map(({ nodeId, metadata }) => [nodeId ?? "", metadata]))
}

export const toJson = (value: Prisma.JsonValue): Prisma.InputJsonValue | typeof Prisma.JsonNull => value ?? Prisma.JsonNull

export const stopped = (executionId: string, node: WorkflowNode): Promise<void> =>
    record(executionId, "EXECUTION", { nodeId: node.id, eventType: "RUN_STOPPED", message: `Stopped before ${node.data.label}` })

// returns null when the run ended (escalated, paused or cancelled) and the orchestrator must stop
// Executes single Node only.
async function runNode(executionId: string, node: WorkflowNode, input: Prisma.JsonValue, context: NodeContext, deps: OrchestratorDeps): Promise<NodeOutput | null> {
    for (let attempt = 0; ; attempt++) {
        try {
            validate(node)
            const output = await execute(node, input, context, deps.handlers)
            await record(executionId, "EXECUTION", { nodeId: node.id, eventType: "NODE_COMPLETED", message: `${node.data.label} done`, metadata: output })
            return output
        } catch (e: unknown) {
            const kind = classifyError(e)
            const message = e instanceof Error ? e.message : String(e)
            const decision = decide(kind, attempt, deps.random)

            if (decision.action === "escalate") {
                await record(executionId, "RECOVERY", { nodeId: node.id, eventType: "ESCALATED", message, metadata: { kind, attempt } })
                await moveStatus(executionId, "FAILED", { error: { nodeId: node.id, kind, message }, finishedAt: new Date() })
                return null
            }

            await record(executionId, "RECOVERY", { nodeId: node.id, eventType: "NODE_RETRYING", message, metadata: { kind, attempt, delayMs: decision.delayMs } })
            await moveStatus(executionId, "RETRYING", { retryCount: { increment: 1 } })
            await deps.sleep(decision.delayMs)
            if (!(await moveStatus(executionId, "RUNNING"))) {
                await stopped(executionId, node)
                return null
            }
        }
    }
}

export async function startRun(executionId: string, engine: Engine): Promise<StartingPoint> {
    const execution = await prisma.execution.findUniqueOrThrow({ where: { id: executionId }, include: { workflow: { select: { userId: true } } } })
    const { nodes, edges } = snapshotSchema.parse(execution.snapshot)
    const { order, confidence } = plan(nodes, edges)

    if (execution.status === "PENDING") {
        await moveStatus(executionId, "RUNNING", { startedAt: new Date() })
        await record(executionId, "PLANNER", { eventType: "PLAN_CREATED", message: `Planned ${order.length} steps`, metadata: { confidence, engine, order: order.map((node) => node.id) } })
    }
    // a crash during the retry wait leaves the run RETRYING; the requeued job picks it back up
    if (execution.status === "RETRYING") await moveStatus(executionId, "RUNNING")

    const done = await completedOutputs(executionId)
    const firstPending = order.findIndex((node) => !done.has(node.id))
    const index = firstPending === -1 ? order.length : firstPending
    const lastDone = order[index - 1]

    return { userId: execution.workflow.userId, order, index, input: lastDone ? (done.get(lastDone.id) ?? null) : execution.input }
}

async function run(executionId: string, deps: OrchestratorDeps): Promise<void> {
    const { userId, order, index, input: firstInput } = await startRun(executionId, "hand-rolled")
    let input = firstInput

    for (const node of order.slice(index)) {
        if (!(await isStillRunning(executionId))) return stopped(executionId, node)

        await prisma.execution.update({ where: { id: executionId }, data: { currentNodeId: node.id } })
        const output = await runNode(executionId, node, input, { userId }, deps)
        if (output === null) return
        input = output
    }

    await moveStatus(executionId, "COMPLETED", { output: toJson(input), currentNodeId: null, finishedAt: new Date() })
}

const isMissingModule = (e: unknown): boolean => e instanceof Error && "code" in e && e.code === "ERR_MODULE_NOT_FOUND"

// LangGraph is optional: without the package the hand-rolled loop runs instead
async function pickRunner(engine?: Engine): Promise<Runner> {
    if (engine === "hand-rolled") return run
    try {
        return (await import("./graph.js")).runWithGraph
    } catch (e: unknown) {
        if (isMissingModule(e)) return run
        throw e
    }
}

// ponytail: in-process run, lost on server restart; BullMQ worker replaces this in M12
export async function runExecution(executionId: string, deps: OrchestratorDeps = defaultDeps): Promise<void> {
    try {
        const runner = await pickRunner(deps.engine)
        await runner(executionId, deps)
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e)
        await moveStatus(executionId, "FAILED", { error: { message }, finishedAt: new Date() })
    }
}
