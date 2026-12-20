import { describe, expect, it } from "vitest"
import { decrypt, encrypt } from "../../helpers/crypto.js"

describe("credential encryption", () => {
    it("gets the original text back", () => {
        expect(decrypt(encrypt("my-discord-token"))).toBe("my-discord-token")
    })

    it("stores the same text differently each time", () => {
        expect(encrypt("my-discord-token")).not.toBe(encrypt("my-discord-token"))
    })

    it("stores three base64url parts and never the plain text", () => {
        const stored = encrypt("my-discord-token")
        expect(stored.split(".")).toHaveLength(3)
        expect(stored).not.toContain("my-discord-token")
        expect(stored).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/)
    })

    it("refuses a value that was changed", () => {
        const [iv, tag, data = ""] = encrypt("my-discord-token").split(".")
        const flipped = (data[0] === "A" ? "B" : "A") + data.slice(1)
        expect(() => decrypt(`${iv}.${tag}.${flipped}`)).toThrow()
    })

    it("refuses a shortened auth tag", () => {
        const [iv, tag = "", data] = encrypt("my-discord-token").split(".")
        const shortTag = Buffer.from(tag, "base64url").subarray(0, 4).toString("base64url")
        expect(() => decrypt(`${iv}.${shortTag}.${data}`)).toThrow()
    })

    it("refuses a value that is not iv.tag.data", () => {
        expect(() => decrypt("only-one-part")).toThrow()
    })
})
