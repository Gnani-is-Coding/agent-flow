import type { Request, Response } from "express"
import { z } from "zod"
import { listExecutionsQuerySchema } from "@agentflow/shared"
import { Services } from "../services/index.js"
import { HttpError } from "../helpers/errorHelpers.js"
import { parseInput } from "../middlewares/validate.js"
import { userIdOf } from "./workflow.controller.js"

function executionIdOf(req: Request): string {
    const result = z.uuid().safeParse(req.params.id)
    if (!result.success) throw new HttpError(404, "Execution not found")
    return result.data
}

async function list(req: Request, res: Response): Promise<void> {
    const data = await Services.execution.list(userIdOf(req), parseInput(listExecutionsQuerySchema, req.query))
    res.status(200).send({ success: true, data })
}

async function getById(req: Request, res: Response): Promise<void> {
    const execution = await Services.execution.getById(userIdOf(req), executionIdOf(req))
    res.status(200).send({ success: true, data: { execution } })
}

async function timeline(req: Request, res: Response): Promise<void> {
    const logs = await Services.execution.timeline(userIdOf(req), executionIdOf(req))
    res.status(200).send({ success: true, data: { logs } })
}

function control(action: "pause" | "resume" | "cancel") {
    return async (req: Request, res: Response): Promise<void> => {
        const execution = await Services.execution[action](userIdOf(req), executionIdOf(req))
        res.status(200).send({ success: true, data: { execution } })
    }
}

export const ExecutionController = {
    list,
    getById,
    timeline,
    pause: control("pause"),
    resume: control("resume"),
    cancel: control("cancel"),
    retry: async (req: Request, res: Response): Promise<void> => {
        const execution = await Services.execution.retry(userIdOf(req), executionIdOf(req))
        res.status(202).send({ success: true, data: { execution } })
    },
}
