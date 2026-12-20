import { discord } from "./discord.js"
import type { Integration } from "./types.js"

export const integrations = { discord } satisfies Record<string, Integration>

export type ProviderSlug = keyof typeof integrations
