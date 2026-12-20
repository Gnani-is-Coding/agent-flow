import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { Redis } from "ioredis"
import { prisma } from "../../config/db.js"
import { ATTEMPTS, CONCURRENCY, createExecutionQueue, type ExecutionQueue, type RunExecution } from "../../queue/executionQueue.js"
import { edge, node } from "../workflows/graphFixtures.js"

const REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://localhost:6379"
const TEST_QUEUE_PREFIX = "test-executions"
const EMAIL = `queue-test-${Date.now()}@example.com`
const graph = { nodes: [node("T", "trigger"), node("A")], edges: [edge("T", "A")] }
const WAIT_TIMEOUT_MS = 10_000

let workflowId = ""
let queue: ExecutionQueue | null = null

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function waitUntil(check: () => boolean | Promise<boolean>): Promise<void> {
    const deadline = Date.now() + WAIT_TIMEOUT_MS
    while (!(await check())) {
        if (Date.now() > deadline) throw new Error("Timed out waiting")
        await sleep(20)
    }
}

function useQueue(run: RunExecution, onRedis = true): ExecutionQueue {
    queue = createExecutionQueue({ redisUrl: onRedis ? REDIS_URL : undefined, name: `${TEST_QUEUE_PREFIX}-${Date.now()}-${Math.random()}`, run })
    return queue
}

async function runningExecution(): Promise<string> {
    const { id } = await prisma.execution.create({ data: { workflowId, workflowVersion: 1, snapshot: graph, status: "RUNNING" } })
    return id
}

beforeAll(async () => {
    const user = await prisma.user.create({ data: { name: "queue", email: EMAIL, passwordHash: "x" } })
    workflowId = (await prisma.workflow.create({ data: { userId: user.id, name: "Queued", trigger: {}, ...graph } })).id
})

afterEach(async () => {
    await queue?.close()
    queue = null
})

afterAll(async () => {
    const redis = new Redis(REDIS_URL)
    const keys = await redis.keys(`bull:${TEST_QUEUE_PREFIX}-*`)
    if (keys.length > 0) await redis.del(...keys)
    await redis.quit()
    await prisma.user.deleteMany({ where: { email: EMAIL } })
    await prisma.$disconnect()
})

describe("execution queue on Redis", () => {
    it("runs an enqueued execution once", async () => {
        const runs: string[] = []
        const q = useQueue(async (id) => {
            runs.push(id)
        })

        await q.enqueue("e1")
        await waitUntil(() => runs.length === 1)
        await sleep(200)

        expect(runs).toEqual(["e1"])
    })

    it("never runs one execution twice at the same time, but still runs a resume that lands mid-run", async () => {
        let active = 0
        let mostAtOnce = 0
        let runs = 0
        const q = useQueue(async () => {
            active++
            mostAtOnce = Math.max(mostAtOnce, active)
            await sleep(300)
            active--
            runs++
        })

        await q.enqueue("e1")
        await waitUntil(() => active === 1)
        await q.enqueue("e1")
        await waitUntil(() => runs === 2)

        expect(mostAtOnce).toBe(1)
    })

    it(`runs up to ${CONCURRENCY} different executions at the same time`, async () => {
        let active = 0
        let mostAtOnce = 0
        const q = useQueue(async () => {
            active++
            mostAtOnce = Math.max(mostAtOnce, active)
            await sleep(300)
            active--
        })

        await Promise.all(Array.from({ length: CONCURRENCY }, (_, i) => q.enqueue(`e${i}`)))
        await waitUntil(() => mostAtOnce === CONCURRENCY)
    })

    it(`retries a crashing run ${ATTEMPTS} times, then marks the execution FAILED`, async () => {
        const id = await runningExecution()
        let calls = 0
        const q = useQueue(async () => {
            calls++
            throw new Error("database unreachable")
        })

        await q.enqueue(id)
        await waitUntil(async () => (await prisma.execution.findUniqueOrThrow({ where: { id } })).status === "FAILED")

        expect(calls).toBe(ATTEMPTS)
    }, 15_000)
})

describe("queued execution ids", () => {
    it("lists a run while its job is still going on Redis", async () => {
        let release: (() => void) | null = null
        const q = useQueue(() => new Promise<void>((resolve) => { release = resolve }))
        const id = await runningExecution()
        await q.enqueue(id)

        await waitUntil(() => release !== null)
        expect((await q.queuedExecutionIds()).has(id)).toBe(true)
        release!()
        await waitUntil(async () => !(await q.queuedExecutionIds()).has(id))
    })

    it("lists nothing without Redis, because memory doesn't survive a restart", async () => {
        expect((await useQueue(async () => {}, false).queuedExecutionIds()).size).toBe(0)
    })
})

describe("execution queue without Redis", () => {
    it("runs the execution in this process", async () => {
        const runs: string[] = []
        const q = useQueue(async (id) => {
            runs.push(id)
        }, false)

        await q.enqueue("e1")
        await waitUntil(() => runs.length === 1)
    })
})
