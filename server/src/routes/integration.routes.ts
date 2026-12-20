import { Router } from "express"
import Controllers from "../controllers/index.js"
import { setEnabledSchema } from "../controllers/integration.controller.js"
import { auth } from "../middlewares/auth.js"
import { credentialsLimiter } from "../middlewares/rateLimit.js"
import { validate } from "../middlewares/validate.js"

export { INTEGRATIONS_BASE_PATH } from "../helpers/oauthState.js"

const IntegrationRouter = Router()
const { IntegrationController } = Controllers

// before auth: the login cookie is sameSite strict, so it never arrives on Discord's redirect
IntegrationRouter.get("/:provider/callback", IntegrationController.callback)

IntegrationRouter.use(auth)

IntegrationRouter.get("/", IntegrationController.list)

IntegrationRouter.post("/:provider/start", credentialsLimiter, IntegrationController.start)

IntegrationRouter.post("/:provider/test", credentialsLimiter, IntegrationController.sendTest)

IntegrationRouter.patch("/:provider", validate(setEnabledSchema), IntegrationController.setEnabled)

IntegrationRouter.delete("/:provider", IntegrationController.disconnect)

export default IntegrationRouter
