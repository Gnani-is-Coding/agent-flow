import { snapshotSchema, type ExecutionEvent } from "@agentflow/shared"
import { prisma } from "../config/db.js"
import { Prisma } from "../generated/prisma/client.js"
import type { LogLevel } from "../generated/prisma/enums.js"
import { handlers } from "./handlers.js"
import { sortNodes } from "./sortNodes.js"
import { moveStatus } from "./transitions.js"

interface LogEntry {
    nodeId?: string
    level: LogLevel
    eventType: ExecutionEvent
    message: string
    metadata?: Prisma.InputJsonValue
}

async function log(executionId: string, entry: LogEntry): Promise<void> {
    await prisma.executionLog.create({ data: { ...entry, executionId, agent: "EXECUTION" } })
}

async function isRunning(id: string): Promise<boolean> {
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

async function run(executionId: string): Promise<void> {
    const execution = await prisma.execution.findUniqueOrThrow({ where: { id: executionId } })
    if (execution.status === "PENDING") await moveStatus(executionId, "RUNNING", { startedAt: new Date() })

    const { nodes, edges } = snapshotSchema.parse(execution.snapshot)
    const done = await completedOutputs(executionId)
    let input: Prisma.JsonValue = execution.input

    for (const node of sortNodes(nodes, edges)) {
        if (done.has(node.id)) {
            input = done.get(node.id) ?? null
            continue
        }
        if (!(await isRunning(executionId))) {
            await log(executionId, { nodeId: node.id, level: "WARNING", eventType: "RUN_STOPPED", message: `Stopped before ${node.data.label}` })
            return
        }

        await prisma.execution.update({ where: { id: executionId }, data: { currentNodeId: node.id } })
        try {
            const output = await handlers[node.data.kind](node.data.config, input)
            await log(executionId, { nodeId: node.id, level: "SUCCESS", eventType: "NODE_COMPLETED", message: `${node.data.label} done`, metadata: output })
            input = output
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : String(e)
            await log(executionId, { nodeId: node.id, level: "ERROR", eventType: "NODE_FAILED", message })
            await moveStatus(executionId, "FAILED", { error: { nodeId: node.id, message }, finishedAt: new Date() })
            return
        }
    }

    await moveStatus(executionId, "COMPLETED", { output: toJson(input), currentNodeId: null, finishedAt: new Date() })
}

// ponytail: in-process run, lost on server restart; BullMQ worker replaces this in M12
export async function runExecution(executionId: string): Promise<void> {
    try {
        await run(executionId)
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e)
        await moveStatus(executionId, "FAILED", { error: { message }, finishedAt: new Date() })
    }
}
