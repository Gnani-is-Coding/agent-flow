import { auth } from "./auth.service.js"
import { execution } from "./execution.service.js"
import { generation } from "./generation/generate.js"
import { integration } from "./integration.service.js"
import { notification } from "./notification.service.js"
import { system } from "./system.service.js"
import { workflow } from "./workflow.service.js"

export const Services = {
    auth,
    workflow,
    generation,
    execution,
    notification,
    integration,
    system,
}
