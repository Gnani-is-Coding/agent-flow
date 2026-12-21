import type { Server as HttpServer } from "node:http"
import { parseCookie } from "cookie"
import { Server, type DefaultEventsMap, type Socket } from "socket.io"
import { NOTIFICATION_EVENT, SOCKET_EVENTS, type ExecutionStatus, type ExecutionStatusPayload } from "@agentflow/shared"
import { env } from "./env.js"
import type { ExecutionLog, Notification } from "../generated/prisma/client.js"
import { ACCESS_COOKIE } from "../helpers/authCookies.js"
import { verifyToken } from "../helpers/tokens.js"
import type { AuthUser } from "../types/auth.types.js"

export interface SocketData {
    user: AuthUser
}

export type AppSocket = Socket<DefaultEventsMap, DefaultEventsMap, DefaultEventsMap, SocketData>

let io: Server | null = null

export const roomOf = (executionId: string): string => `execution:${executionId}`
export const userRoomOf = (userId: string): string => `user:${userId}`

// the client and server can live on different sites in prod, where the login cookie never reaches the socket,
// so a short-lived socket token in the handshake comes first; the cookie still works when both share a site
function authenticate(socket: AppSocket, next: (error?: Error) => void): void {
    const handshakeToken: unknown = socket.handshake.auth?.token
    const socketToken = typeof handshakeToken === "string" ? handshakeToken : undefined
    const cookieToken = parseCookie(socket.handshake.headers.cookie ?? "")[ACCESS_COOKIE]
    if (!socketToken && !cookieToken) return next(new Error("Not authenticated"))

    try {
        socket.data.user = socketToken ? verifyToken(socketToken, "socket") : verifyToken(cookieToken ?? "", "access")
        next()
    } catch (e: unknown) {
        next(e instanceof Error ? e : new Error("Not authenticated"))
    }
}

export function initSocket(httpServer: HttpServer, onConnection: (socket: AppSocket) => void): void {
    io = new Server(httpServer, { cors: { origin: env.ALLOWED_ORIGINS, credentials: true } })
    io.use(authenticate)
    io.on("connection", (socket: AppSocket) => {
        // put this socket in its user's room, so every tab of that user can be reached
        // io.to(room).emit(...) send message to room
        socket.join(userRoomOf(socket.data.user.id))
        onConnection(socket)
    })
}

// does nothing when no socket server was started, as in most tests
export function emitExecutionEvent(log: ExecutionLog): void {
    io?.to(roomOf(log.executionId)).emit(SOCKET_EVENTS.executionEvent, log)
}

export function emitExecutionStatus(executionId: string, status: ExecutionStatus, userId: string): void {
    const payload: ExecutionStatusPayload = { executionId, status }
    // also send this to the room of userId, so the /executions list hears about runs it never watched.
    //   Chain a second .to(...) before .emit: a socket that sits in both rooms still gets the event once.
    io?.to(userRoomOf(userId)).to(roomOf(executionId)).emit(SOCKET_EVENTS.executionStatus, payload)
    // io?.to(roomOf(executionId)).emit(SOCKET_EVENTS.executionStatus, payload)
}

export function emitNotification(notification: Notification): void {
    const userRoom = userRoomOf(notification.userId)
    io?.to(userRoom).emit(NOTIFICATION_EVENT, notification) // pushing this notification message.
    // send NOTIFICATION_EVENT with the notification to the room of notification.userId
}

export async function closeSocket(): Promise<void> {
    await io?.close()
    io = null
}
