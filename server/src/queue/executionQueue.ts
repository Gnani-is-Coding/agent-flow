import { Queue, Worker } from "bullmq"
import { Redis } from "ioredis"
import { moveStatus } from "../engine/transitions.js"

export type RunExecution = (executionId: string) => Promise<void>

export interface ExecutionQueue {
    enqueue: (executionId: string) => Promise<void>
    // runs that still have a job waiting or running, so a restart can tell which runs were lost
    queuedExecutionIds: () => Promise<Set<string>>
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
        // nothing in memory survives a restart
        queuedExecutionIds: async () => new Set(),
        close: async () => { },
    }
}

function redisQueue(redisUrl: string, name: string, run: RunExecution): ExecutionQueue {
    // "enableOfflineQueue": fail at once when Redis is down, instead of holding the HTTP request open
    const queueConnection = new Redis(redisUrl, { enableOfflineQueue: false }) // helps in fail fast.
    const workerConnection = new Redis(redisUrl, { maxRetriesPerRequest: null }) // workersConnection gets hold Open, 
    // until a job arrives so cant use this connection.

    // Each needs the opposite setting. One waits forever and the other fails fast, so they can't share a connection.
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
        if (!job || job.attemptsMade < (job.opts.attempts ?? 1)) return // Comes from lineNo. 65 - 70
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
                deduplication: { id: executionId, keepLastIfActive: true }, // "keepLastIfActive" ensures that it avoids duplicate 
                // jobs for same execution.

                // How the duplicate check works(deduplication: { id: executionId, keepLastIfActive: true }):

                //  1. First add.BullMQ creates the job and also writes a marker in Redis, roughly de: <executionId>, pointing to that job.Job ids
                //     and the duplicate- check id are separate: every job gets its own id, and the check uses the executionId.
                //  2. Another add while that job is waiting or delayed.Redis sees the marker and ignores the add.It still counts as one job.
                //  3. Another add while that job is running.Because of keepLastIfActive, BullMQ doesn't drop it. It keeps it as the one job to run
                //     after the current one finishes.Further clicks replace that held job instead of stacking up.
                //  4. The job finishes or fails for good.The marker is cleared, and the next add creates a fresh job.

            })
        },
        queuedExecutionIds: async () => {
            const jobs = await queue.getJobs(["active", "waiting", "delayed", "prioritized", "waiting-children"])
            return new Set(jobs.map((job) => job.data.executionId))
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
