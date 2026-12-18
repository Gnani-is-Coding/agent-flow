import { Worker } from "bullmq"

const time = (): string => new Date().toLocaleTimeString()

const worker = new Worker(
    "toy",
    async (job) => {
        console.log(`${time()} start job ${job.id}, tries before this one: ${job.attemptsMade}`)
        throw new Error("boom")
    },
    { connection: { host: "localhost", port: 6379 } },
)

worker.on("failed", (job, error) => {
    console.log(`${time()} failed job ${job?.id}: ${error.message}, tries so far: ${job?.attemptsMade}`)
})

console.log(`${time()} worker waiting for jobs`)
