import express from "express";
import cors, { type CorsOptions } from "cors"
import helmet from "helmet";
import morgan from "morgan";
import compression from "compression";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middlewares/GlobalErrorhandler.js";
import { HttpError } from "./helpers/errorHelpers.js";
import { redactUrl } from "./helpers/redactUrl.js";
import { env } from "./config/env.js";
import AuthRouter from "./routes/auth.routes.js";
import { AUTH_BASE_PATH } from "./helpers/authCookies.js";
import WorkflowRouter, { WORKFLOWS_BASE_PATH } from "./routes/workflow.routes.js";
import ExecutionRouter, { EXECUTIONS_BASE_PATH } from "./routes/execution.routes.js";
import NotificationRouter, { NOTIFICATIONS_BASE_PATH } from "./routes/notification.routes.js";
import IntegrationRouter, { INTEGRATIONS_BASE_PATH } from "./routes/integration.routes.js";

const app = express()

// ”Setting some origin means only that domain can access my server” ?
// No.It means browsers will only let JavaScript from that origin read responses.The server still responds to all requests.
const corsOptions: CorsOptions = {
    origin: (origin, cb) => {
        if (!origin || env.ALLOWED_ORIGINS.includes(origin)) {
            cb(null, true)
        } else {
            cb(new HttpError(403, `Origin ${origin} is not allowed to call this API. Add it to ALLOWED_ORIGINS on the server.`))
        }
    },
    credentials: true,
    optionsSuccessStatus: 200
}

// middlewares in here
app.use(cors(corsOptions))
app.use(helmet()) // Content Security Policy (CSP): Helps prevent Cross-Site Scripting (XSS) attacks by controlling resources the browser can load.
app.use(express.json())
app.use(cookieParser())
app.use(compression()) // helps in compressing text based(HTML, CSS, JSON, JS) payloads using Gzip.
// the OAuth callback carries a one-time code in its query; keep it out of the logs
morgan.token("url", (req: express.Request) => redactUrl(req.originalUrl))
app.use(morgan(env.MORGAN_LOG_FORMAT)) //logging setup
// can also use winston for logging.
// A Worker to stream the logs to a Diagnostic Channel, and gets written into the path specificed.


// routes
app.use(AUTH_BASE_PATH, AuthRouter)
app.use(WORKFLOWS_BASE_PATH, WorkflowRouter)
app.use(EXECUTIONS_BASE_PATH, ExecutionRouter)
app.use(NOTIFICATIONS_BASE_PATH, NotificationRouter)
app.use(INTEGRATIONS_BASE_PATH, IntegrationRouter)

app.get("/api/health-check", (_, res) => {
    return res.status(200).send({ message: "Healthy", env: env.ENV })
})


// Why is this registered after all the routes ?
// Express sets middlewares top to bottom.
app.use(errorHandler) //Global Error handler.

export default app