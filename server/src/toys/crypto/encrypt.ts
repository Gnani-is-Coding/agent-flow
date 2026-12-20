import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

const key = randomBytes(32) // the real one will come from .env

function encrypt(text: string): string {
    const iv = randomBytes(12)
    const cipher = createCipheriv("aes-256-gcm", key, iv)
    const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()])
    const tag = cipher.getAuthTag()
    return [iv, tag, data].map((part) => part.toString("base64url")).join(".")
}

function decrypt(stored: string): string {
    const [iv, tag, data] = stored.split(".").map((part) => Buffer.from(part, "base64url"))
    if (!iv || !tag || !data) throw new Error("Stored value must be iv.tag.data")
    const decipher = createDecipheriv("aes-256-gcm", key, iv)
    decipher.setAuthTag(tag)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")
}

const first = encrypt("my-discord-token")
const second = encrypt("my-discord-token")
console.log("1. same token, encrypted twice:")
console.log("  ", first)
console.log("  ", second)

console.log("2. decrypted:", decrypt(first))

const middle = Math.floor(first.length / 2)
const swapped = first[middle] === "A" ? "B" : "A"
const tampered = first.slice(0, middle) + swapped + first.slice(middle + 1)
console.log("3. one character changed:", tampered)
try {
    console.log("   decrypted:", decrypt(tampered))
} catch (e: unknown) {
    console.log("   error:", e instanceof Error ? e.message : String(e))
}
