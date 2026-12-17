import { Queue, Worker } from "bullmq"
import { Redis } from "ioredis"
import { moveStatus } from "../engine/transitions.js"

export type RunExecution = (executionId: string) => Promise<void>

export interface ExecutionQueue {
    enqueue: (executionId: string) => Promise<void>
    close: () => Promise<void>
}

export interface ExecutionQueueOptions {
    redisUrl?: string
    name?: string
    run: RunExecution
}

export const QUEUE_NAME = "executions"
export const ATTEMPTS = 3
export const BACKOFF_MS = 1000
export const CONCURRENCY = 5

const warn = (what: string) => (e: unknown): void => process.emitWarning(`${what}: ${String(e)}`)

// ponytail: lost on restart, and a fast pause/resume can start two runners; set REDIS_URL to fix both
function inMemoryQueue(run: RunExecution): ExecutionQueue {
    return {
        enqueue: async (executionId) => {
            run(executionId).catch(warn(`Execution ${executionId} crashed`))
        },
        close: async () => { },
    }
}

function redisQueue(redisUrl: string, name: string, run: RunExecution): ExecutionQueue {
    // fail at once when Redis is down, instead of holding the HTTP request open
    const queueConnection = new Redis(redisUrl, { enableOfflineQueue: false })
    const workerConnection = new Redis(redisUrl, { maxRetriesPerRequest: null })
    const queue = new Queue(name, { connection: queueConnection })

    const worker = new Worker<{ executionId: string }>(name, async (job) => {
        await run(job.data.executionId)
    }, {
        connection: workerConnection,
        concurrency: CONCURRENCY,
        // each dev restart mid-run counts as a stall; the default of 1 would fail the run on the second
        maxStalledCount: ATTEMPTS,
    })

    // "failed" fires after every failed try; only the last one ends the run
    worker.on("failed", async (job, error) => {
        if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) return
        await moveStatus(job.data.executionId, "FAILED", { error: { message: error.message }, finishedAt: new Date() })
            .catch(warn(`Marking execution ${job.data.executionId} FAILED`))
    })

    queue.on("error", warn("Execution queue"))
    worker.on("error", warn("Execution worker"))

    return {
        enqueue: async (executionId) => {
            await queue.add("run", { executionId }, {
                attempts: ATTEMPTS,
                backoff: { type: "exponential", delay: BACKOFF_MS },
                removeOnComplete: true,
                removeOnFail: true,
                // one runner per execution; a resume that lands mid-run runs once the current one ends
                deduplication: { id: executionId, keepLastIfActive: true },
            })
        },
        close: async () => {
            await worker.close()
            await queue.close()
            await Promise.all([queueConnection.quit(), workerConnection.quit()])
        },
    }
}

export function createExecutionQueue({ redisUrl, name = QUEUE_NAME, run }: ExecutionQueueOptions): ExecutionQueue {
    return redisUrl ? redisQueue(redisUrl, name, run) : inMemoryQueue(run)
}
