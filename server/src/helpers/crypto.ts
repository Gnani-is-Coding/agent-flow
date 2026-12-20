import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"
import { env } from "../config/env.js"

const ALGORITHM = "aes-256-gcm"
const IV_BYTES = 12
const TAG_BYTES = 16

export function encrypt(text: string): string {
    const iv = randomBytes(IV_BYTES)
    const cipher = createCipheriv(ALGORITHM, env.CREDENTIAL_ENCRYPTION_KEY, iv)
    const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()])
    const tag = cipher.getAuthTag()
    return [iv, tag, data].map(part => part.toString("base64url")).join(".")
}

export function decrypt(stored: string): string {
    const [iv, tag, data] = stored.split(".").map((part) => Buffer.from(part, "base64url"))
    if (!iv || !tag || !data) throw new Error("Stored value must be iv.tag.data")

    const decipher = createDecipheriv(ALGORITHM, env.CREDENTIAL_ENCRYPTION_KEY, iv, { authTagLength: TAG_BYTES })
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")
}
