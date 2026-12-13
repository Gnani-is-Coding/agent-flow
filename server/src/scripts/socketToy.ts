import { createServer } from "node:http";
import { Server } from "socket.io"

const httpServer = createServer()
const io = new Server(httpServer)

io.on("connection", (socket) => {
    console.log("Connected", socket.id)

    socket.on("hello", (name) => {
        socket.emit("welcome", `Hi ${name}`)
    })
})

io.use((socket, next) => {
    const token = socket.handshake.auth.token
    if (token !== "secret") return next(new Error("Not authenticated"))
    socket.data.userId = "user-1"
    next()
})

httpServer.listen(4000, () => console.log("Server on 4000"))



