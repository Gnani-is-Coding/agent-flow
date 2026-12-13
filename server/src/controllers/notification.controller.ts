import type { Request, Response } from "express"
import { Services } from "../services/index.js"
import { userIdOf } from "./workflow.controller.js"

async function list(req: Request, res: Response): Promise<void> {
    const data = await Services.notification.list(userIdOf(req))
    res.status(200).send({ success: true, data })
}

async function markAllRead(req: Request, res: Response): Promise<void> {
    await Services.notification.markAllRead(userIdOf(req))
    res.status(204).send()
}

export const NotificationController = { list, markAllRead }
