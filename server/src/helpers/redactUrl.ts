export const REDACTED = "[redacted]"

// a text replace keeps every other param byte-for-byte, which parsing and re-encoding would not
const SECRET_PARAM_VALUE = /([?&](?:code|state)=)[^&#]*/g

export function redactUrl(url: string): string {
    return url.replace(SECRET_PARAM_VALUE, `$1${REDACTED}`)
}
