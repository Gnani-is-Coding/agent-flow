import type { Request, Response } from "express"
import { z } from "zod"
import { HttpError } from "../helpers/errorHelpers.js"
import { createState, OAUTH_STATE_COOKIE, readState, stateCookieOptions } from "../helpers/oauthState.js"
import { integrations, type ProviderSlug } from "../integrations/index.js"
import { parseInput } from "../middlewares/validate.js"
import { Services } from "../services/index.js"
import { userIdOf } from "./workflow.controller.js"

export const INTEGRATIONS_PAGE = "/integrations"

const providerParams = z.object({ provider: z.enum(Object.keys(integrations) as [ProviderSlug]) })
const slugOf = (req: Request): ProviderSlug => parseInput(providerParams, req.params).provider
export const setEnabledSchema = z.object({ enabled: z.boolean() })

async function list(req: Request, res: Response): Promise<void> {
    const data = await Services.integration.list(userIdOf(req))
    res.status(200).send({ success: true, data })
}

// POST + JSON so the client's 401-refresh retry works; the page then navigates to the url
async function start(req: Request, res: Response): Promise<void> {
    const slug = slugOf(req)
    const { state, cookie } = createState(userIdOf(req))
    res.cookie(OAUTH_STATE_COOKIE, cookie, stateCookieOptions)
    res.status(200).send({ success: true, data: { url: Services.integration.authorizeUrl(slug, state) } })
}

// the browser lands here from Discord, so every outcome redirects back to the page instead of returning JSON
async function callback(req: Request, res: Response): Promise<void> {
    const slug = slugOf(req)
    res.clearCookie(OAUTH_STATE_COOKIE, stateCookieOptions)
    try {
        if (req.query.error) throw new HttpError(400, "Connection cancelled")
        const userId = readState(req.cookies?.[OAUTH_STATE_COOKIE], req.query.state)
        if (typeof req.query.code !== "string") throw new HttpError(400, "Discord sent no code, try connecting again")
        await Services.integration.connect(userId, slug, req.query.code)
        res.redirect(`${INTEGRATIONS_PAGE}?connected=${slug}`)
    } catch (e: unknown) {
        process.emitWarning(`${slug} connect failed: ${String(e)}`)
        const message = e instanceof HttpError ? e.message : "Something went wrong, try connecting again"
        res.redirect(`${INTEGRATIONS_PAGE}?${new URLSearchParams({ error: message })}`)
    }
}

async function sendTest(req: Request, res: Response): Promise<void> {
    await Services.integration.sendTest(userIdOf(req), slugOf(req))
    res.status(204).send()
}

async function setEnabled(req: Request, res: Response): Promise<void> {
    await Services.integration.setEnabled(userIdOf(req), slugOf(req), req.body.enabled)
    res.status(204).send()
}

async function disconnect(req: Request, res: Response): Promise<void> {
    await Services.integration.disconnect(userIdOf(req), slugOf(req))
    res.status(204).send()
}

export const IntegrationController = { list, start, callback, sendTest, setEnabled, disconnect }
