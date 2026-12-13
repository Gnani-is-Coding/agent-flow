import { createServer } from "node:http"
import { env } from "./config/env.js"
import { initSocket } from "./config/socket.js"
import app from "./app.js"
import { registerExecutionHandlers } from "./sockets/execution.socket.js"

const server = createServer(app)
initSocket(server, registerExecutionHandlers)

server.listen(env.PORT, () => {
    console.log(`Listening at ${env.PORT}`)
})
