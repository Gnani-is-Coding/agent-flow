import { Queue } from "bullmq"

const queue = new Queue("toy", { connection: { host: "localhost", port: 6379 } })

const job = await queue.add(
    "run",
    { executionId: "42" },
    { attempts: 3, backoff: { type: "exponential", delay: 1000 } },
)
console.log(`added job ${job.id}`)

await queue.close()
