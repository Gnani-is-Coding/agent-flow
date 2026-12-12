import { snapshotSchema, type ExecutionEvent, type WorkflowNode } from "@agentflow/shared"
import { prisma } from "../config/db.js"
import { Prisma } from "../generated/prisma/client.js"
import { execute, type HandlerMap } from "./agents/executionAgent.js"
import { record } from "./agents/monitoringAgent.js"
import { plan } from "./agents/plannerAgent.js"
import { classifyError, decide } from "./agents/recoveryAgent.js"
import { validate } from "./agents/validationAgent.js"
import { handlers, type NodeOutput } from "./handlers.js"
import { moveStatus } from "./transitions.js"

export interface OrchestratorDeps {
    handlers: HandlerMap
    sleep: (ms: number) => Promise<void>
    random: () => number
}

const defaultDeps: OrchestratorDeps = {
    handlers,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    random: Math.random,
}

async function isStillRunning(id: string): Promise<boolean> {
    const { status } = await prisma.execution.findUniqueOrThrow({ where: { id }, select: { status: true } })
    return status === "RUNNING"
}

// a node logged as completed already ran before a pause, so resume skips it
async function completedOutputs(executionId: string): Promise<Map<string, Prisma.JsonValue>> {
    const logs = await prisma.executionLog.findMany({
        where: { executionId, eventType: "NODE_COMPLETED" satisfies ExecutionEvent },
        select: { nodeId: true, metadata: true },
    })
    return new Map(logs.map(({ nodeId, metadata }) => [nodeId ?? "", metadata]))
}

const toJson = (value: Prisma.JsonValue): Prisma.InputJsonValue | typeof Prisma.JsonNull => value ?? Prisma.JsonNull

const stopped = (executionId: string, node: WorkflowNode): Promise<void> =>
    record(executionId, "EXECUTION", { nodeId: node.id, eventType: "RUN_STOPPED", message: `Stopped before ${node.data.label}` })

// returns null when the run ended (escalated, paused or cancelled) and the orchestrator must stop
async function runNode(executionId: string, node: WorkflowNode, input: Prisma.JsonValue, deps: OrchestratorDeps): Promise<NodeOutput | null> {
    for (let attempt = 0; ; attempt++) {
        try {
            validate(node)
            const output = await execute(node, input, deps.handlers)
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

// Orchestrator in action:
async function run(executionId: string, deps: OrchestratorDeps): Promise<void> {
    const execution = await prisma.execution.findUniqueOrThrow({ where: { id: executionId } })
    const { nodes, edges } = snapshotSchema.parse(execution.snapshot)
    const { order, confidence } = plan(nodes, edges) // Planner Agent

    if (execution.status === "PENDING") {
        await moveStatus(executionId, "RUNNING", { startedAt: new Date() })
        await record(executionId, "PLANNER", { eventType: "PLAN_CREATED", message: `Planned ${order.length} steps`, metadata: { confidence, order: order.map((node) => node.id) } })
    }

    const done = await completedOutputs(executionId)
    let input: Prisma.JsonValue = execution.input

    for (const node of order) {
        if (done.has(node.id)) {
            input = done.get(node.id) ?? null
            continue
        }
        if (!(await isStillRunning(executionId))) return stopped(executionId, node) // client cancelled or paused during execution.

        await prisma.execution.update({ where: { id: executionId }, data: { currentNodeId: node.id } })
        const output = await runNode(executionId, node, input, deps)
        if (output === null) return
        input = output
    }

    await moveStatus(executionId, "COMPLETED", { output: toJson(input), currentNodeId: null, finishedAt: new Date() })
}

// ponytail: in-process run, lost on server restart; BullMQ worker replaces this in M12
export async function runExecution(executionId: string, deps: OrchestratorDeps = defaultDeps): Promise<void> {
    try {
        await run(executionId, deps)
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e)
        await moveStatus(executionId, "FAILED", { error: { message }, finishedAt: new Date() })
    }
}
