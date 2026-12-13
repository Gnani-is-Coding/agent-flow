import { Router } from "express"
import Controllers from "../controllers/index.js"
import { auth } from "../middlewares/auth.js"

export const NOTIFICATIONS_BASE_PATH = "/api/v1/notifications"

const NotificationRouter = Router()
const { NotificationController } = Controllers

NotificationRouter.use(auth)

NotificationRouter.get("/", NotificationController.list)

NotificationRouter.post("/read", NotificationController.markAllRead)

export default NotificationRouter
