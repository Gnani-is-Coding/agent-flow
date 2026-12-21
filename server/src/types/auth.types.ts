import { z } from "zod"
import { Role } from "../generated/prisma/enums.js"
import type { User } from "../generated/prisma/client.js"

export const TOKEN_TYPES = ["access", "refresh", "socket"] as const

export const tokenPayloadSchema = z.object({
    id: z.string(),
    role: z.enum(Role),
    type: z.enum(TOKEN_TYPES),
})

export type TokenType = (typeof TOKEN_TYPES)[number]
export type AuthUser = Omit<z.infer<typeof tokenPayloadSchema>, "type">
export type PublicUser = Omit<User, "passwordHash">

export interface AuthTokens {
    authToken: string
    refreshToken: string
}

export interface AuthResult extends AuthTokens {
    user: PublicUser
}
