import { z } from "zod"
import { SOCKET_EVENTS, type WatchReply } from "@agentflow/shared"
import { roomOf, type AppSocket } from "../config/socket.js"
import { HttpError } from "../helpers/errorHelpers.js"
import { execution } from "../services/execution.service.js"

const executionIdSchema = z.uuid()

export function registerExecutionHandlers(socket: AppSocket): void {
    socket.on(SOCKET_EVENTS.watchExecution, async (rawId: unknown, reply: unknown) => {
        const answer = (result: WatchReply): void => {
            if (typeof reply === "function") reply(result)
        }

        const parsed = executionIdSchema.safeParse(rawId)
        if (!parsed.success) return answer({ ok: false, error: "Invalid execution id" })

        try {
            await execution.getById(socket.data.user.id, parsed.data)
            await socket.join(roomOf(parsed.data))
            answer({ ok: true })
        } catch (e: unknown) {
            answer({ ok: false, error: e instanceof HttpError ? e.message : "Could not watch execution" })
        }
    })
}
