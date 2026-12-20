import { createServer } from "node:http"
import { env } from "./config/env.js"
import { initSocket } from "./config/socket.js"
import app from "./app.js"
import { registerExecutionHandlers } from "./sockets/execution.socket.js"
import { Services } from "./services/index.js"

const server = createServer(app)
initSocket(server, registerExecutionHandlers)

server.listen(env.PORT, () => {
    console.log(`Listening at ${env.PORT}`)
    Services.execution
        .failLostRuns()
        .then((count) => count > 0 && process.emitWarning(`Marked ${count} run(s) lost in a restart as FAILED`))
        .catch((e: unknown) => process.emitWarning(`Checking for lost runs failed: ${String(e)}`))
})
