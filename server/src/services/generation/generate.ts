import type { GeneratedGraph } from "@agentflow/shared"
import { runGenerator } from "./generateGraph.js"
import { PROVIDERS, type Provider } from "./providers.js"

function generateWorkflow(prompt: string, providers: readonly Provider[] = PROVIDERS): Promise<GeneratedGraph> {
    return runGenerator(prompt, providers)
}

export { generateWorkflow }
export const generation = { generateWorkflow }
