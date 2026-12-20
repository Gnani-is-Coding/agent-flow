import { Router } from "express"
import Controllers from "../controllers/index.js"
import { auth } from "../middlewares/auth.js"

export const EXECUTIONS_BASE_PATH = "/api/v1/executions"

const ExecutionRouter = Router()
const { ExecutionController } = Controllers

ExecutionRouter.use(auth)

ExecutionRouter.get("/", ExecutionController.list)

ExecutionRouter.get("/:id", ExecutionController.getById)

ExecutionRouter.get("/:id/timeline", ExecutionController.timeline)

ExecutionRouter.post("/:id/pause", ExecutionController.pause)

ExecutionRouter.post("/:id/resume", ExecutionController.resume)

ExecutionRouter.post("/:id/cancel", ExecutionController.cancel)

ExecutionRouter.post("/:id/retry", ExecutionController.retry)

export default ExecutionRouter
