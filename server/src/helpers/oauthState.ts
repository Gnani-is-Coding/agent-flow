import { randomBytes } from "node:crypto"
import type { CookieOptions } from "express"
import jwt from "jsonwebtoken"
import { z } from "zod"
import { env } from "../config/env.js"
import { HttpError } from "./errorHelpers.js"

export const INTEGRATIONS_BASE_PATH = "/api/v1/integrations"
export const OAUTH_STATE_COOKIE = "oauthState"
const STATE_TTL_SECONDS = 600
const STATE_BYTES = 32

// lax, not strict: the browser must send it when Discord redirects back to the callback
export const stateCookieOptions: CookieOptions = {
    httpOnly: true,
    secure: env.ENV === "prod",
    sameSite: "lax",
    path: INTEGRATIONS_BASE_PATH,
    maxAge: STATE_TTL_SECONDS * 1000,
}

export const statePayloadSchema = z.object({ userId: z.string(), state: z.string() })

export function createState(userId: string): { state: string; cookie: string } {
    const state = randomBytes(STATE_BYTES).toString("base64url")
    const cookie = jwt.sign({ userId, state }, env.JWT_SECRET, { algorithm: "HS256", expiresIn: STATE_TTL_SECONDS })
    return { state, cookie }
}

export const INVALID_STATE = "This connection link expired or isn't yours, try connecting again"

export function readState(cookie: unknown, returnedState: unknown): string {
    if (typeof cookie !== "string" || typeof returnedState !== "string") throw new HttpError(400, INVALID_STATE)

    let payload: unknown
    try {
        payload = jwt.verify(cookie, env.JWT_SECRET, { algorithms: ["HS256"] })
    } catch {
        throw new HttpError(400, INVALID_STATE)
    }

    const parsed = statePayloadSchema.safeParse(payload)
    if (!parsed.success || parsed.data.state !== returnedState) throw new HttpError(400, INVALID_STATE)
    return parsed.data.userId
}
