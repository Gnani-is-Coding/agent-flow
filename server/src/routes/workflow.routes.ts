import { Router } from "express"
import Controllers from "../controllers/index.js"
import { auth } from "../middlewares/auth.js"
import { generateLimiter } from "../middlewares/rateLimit.js"
import { validate } from "../middlewares/validate.js"
import { createWorkflowSchema, generateWorkflowSchema, updateWorkflowSchema } from "@agentflow/shared"

export const WORKFLOWS_BASE_PATH = "/api/v1/workflows"

const WorkflowRouter = Router()
const { WorkflowController } = Controllers

WorkflowRouter.use(auth)

// before /:id, or Express reads "dashboard" as an id
WorkflowRouter.get("/dashboard", WorkflowController.dashboard)

WorkflowRouter.get("/", WorkflowController.list)

WorkflowRouter.post("/", validate(createWorkflowSchema), WorkflowController.create)

WorkflowRouter.post("/generate", generateLimiter, validate(generateWorkflowSchema), WorkflowController.generate)

WorkflowRouter.get("/:id", WorkflowController.getById)

WorkflowRouter.put("/:id", validate(updateWorkflowSchema), WorkflowController.update)

WorkflowRouter.post("/:id/duplicate", WorkflowController.duplicate)

WorkflowRouter.post("/:id/execute", WorkflowController.execute)

WorkflowRouter.delete("/:id", WorkflowController.remove)

export default WorkflowRouter
