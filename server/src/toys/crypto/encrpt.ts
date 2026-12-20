import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

const key = randomBytes(32)  // the real one will come from .env

// lock
const cipher = createCipheriv("aes-256-gcm", key, iv)
const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()])
const tag = cipher.getAuthTag()

// unlock
const decipher = createDecipheriv("aes-256-gcm", key, iv)
decipher.setAuthTag(tag)
const text = Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")