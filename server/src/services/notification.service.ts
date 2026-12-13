import { z } from "zod"
import type { NotificationType } from "@agentflow/shared"
import { prisma } from "../config/db.js"
import type { Notification, Prisma } from "../generated/prisma/client.js"
import { emitNotification } from "../config/socket.js"

const LIST_LIMIT = 20

interface Wording {
    title: string
    message: (workflowName: string, reason: string) => string
}

const WORDING: Record<NotificationType, Wording> = {
    SUCCESS: { title: "Run completed", message: (name) => `"${name}" finished successfully` },
    ESCALATION: { title: "Run needs attention", message: (name, reason) => `"${name}" stopped: ${reason}` },
    FAILURE: { title: "Run failed", message: (name, reason) => `"${name}" failed: ${reason}` },
}

const savedError = z.object({ message: z.string().default("unknown error"), kind: z.string().optional() })

// recovery records the error kind when it gives up on a node; a crash has no kind
function typeFor(status: string, error: Prisma.JsonValue): { type: NotificationType; reason: string } | null {
    if (status === "COMPLETED") return { type: "SUCCESS", reason: "" }
    if (status !== "FAILED") return null

    const parsed = savedError.safeParse(error)
    const reason = parsed.success ? parsed.data.message : "unknown error"
    return { type: parsed.success && parsed.data.kind ? "ESCALATION" : "FAILURE", reason }
}

async function notifyRunEnded(executionId: string): Promise<Notification | null> {
    const execution = await prisma.execution.findUnique({
        where: { id: executionId },
        select: { status: true, error: true, workflow: { select: { userId: true, name: true } } },
    })
    const ending = execution && typeFor(execution.status, execution.error)
    if (!execution || !ending) return null

    const { title, message } = WORDING[ending.type]
    const notification = await prisma.notification.create({
        data: { userId: execution.workflow.userId, executionId, type: ending.type, title, message: message(execution.workflow.name, ending.reason) },
    })
    // push the saved notification to its user's room
    emitNotification(notification)
    return notification
}

async function list(userId: string): Promise<{ items: Notification[]; unreadCount: number }> {
    const [items, unreadCount] = await Promise.all([
        prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: LIST_LIMIT }),
        prisma.notification.count({ where: { userId, isRead: false } }),
    ])
    return { items, unreadCount }
}

async function markAllRead(userId: string): Promise<void> {
    await prisma.notification.updateMany({ where: { userId, isRead: false }, data: { isRead: true } })
}

export const notification = { notifyRunEnded, list, markAllRead }
