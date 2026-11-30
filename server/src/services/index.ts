import { auth } from "./auth.service.js"
import { generation } from "./generation/generate.js"
import { workflow } from "./workflow.service.js"

export const Services = {
    auth,
    workflow,
    generation,
}
