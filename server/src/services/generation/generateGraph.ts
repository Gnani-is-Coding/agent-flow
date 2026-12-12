import type { GeneratedGraph } from "@agentflow/shared"
import { Annotation, END, START, StateGraph } from "@langchain/langgraph"
import { parseReply } from "./parseReply.js"
import { SYSTEM_PROMPT } from "./prompt.js"
import type { Provider } from "./providers.js"
import { buildFromRules } from "./ruleBased.js"

export const MAX_ATTEMPTS_PER_PROVIDER = 2
const MAX_ERROR_LENGTH = 500

const GeneratorState = Annotation.Root({
    prompt: Annotation<string>,
    providerIndex: Annotation<number>,
    attempt: Annotation<number>,
    reply: Annotation<string | null>,
    feedback: Annotation<string | null>,
    result: Annotation<GeneratedGraph | null>,
})

type State = typeof GeneratorState.State
type Update = Partial<State>

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e))

function warn(provider: Provider, e: unknown): void {
    console.warn(`[generate] ${provider.source} failed:`, messageOf(e))
}

// the model keeps no memory between calls, so the retry carries its last reply and why it was rejected
function feedbackFor(reply: string, e: unknown): string {
    return `Your previous reply was:\n${reply}\n\nIt was rejected: ${messageOf(e).slice(0, MAX_ERROR_LENGTH)}\nReply again with only the corrected JSON.`
}

export async function runGenerator(prompt: string, providers: readonly Provider[]): Promise<GeneratedGraph> {
    function nextProvider(state: State): Update {
        const index = providers.findIndex((provider, i) => i > state.providerIndex && provider.isConfigured)
        return { providerIndex: index === -1 ? providers.length : index, attempt: 0, reply: null, feedback: null }
    }

    async function callModel(state: State): Promise<Update> {
        const provider = providers[state.providerIndex]
        if (!provider) return { reply: null }

        const userMessage = state.feedback ? `${state.prompt}\n\n${state.feedback}` : state.prompt
        try {
            return { reply: await provider.complete(SYSTEM_PROMPT, userMessage), attempt: state.attempt + 1 }
        } catch (e: unknown) {
            warn(provider, e)
            return { reply: null }
        }
    }

    function parse(state: State): Update {
        const provider = providers[state.providerIndex]
        if (!provider || state.reply === null) return { result: null }

        try {
            return { result: { ...parseReply(state.reply), source: provider.source } }
        } catch (e: unknown) {
            warn(provider, e)
            return { result: null, feedback: feedbackFor(state.reply, e) }
        }
    }

    const useRules = (state: State): Update => ({ result: buildFromRules(state.prompt) })

    const afterNextProvider = (state: State): "callModel" | "useRules" => (state.providerIndex < providers.length ? "callModel" : "useRules")
    const afterCallModel = (state: State): "parse" | "nextProvider" => (state.reply === null ? "nextProvider" : "parse")
    const afterParse = (state: State): typeof END | "nextProvider" | "callModel" => {
        if (state.result) return END
        if (state.feedback && state.attempt < MAX_ATTEMPTS_PER_PROVIDER) return "callModel"
        return "nextProvider"
    }

    const graph = new StateGraph(GeneratorState)
        .addNode("nextProvider", nextProvider)
        .addNode("callModel", callModel)
        .addNode("parse", parse)
        .addNode("useRules", useRules)
        .addEdge(START, "nextProvider")
        .addConditionalEdges("nextProvider", afterNextProvider, ["callModel", "useRules"])
        .addConditionalEdges("callModel", afterCallModel, ["parse", "nextProvider"])
        .addConditionalEdges("parse", afterParse, ["nextProvider", "callModel", END])
        .addEdge("useRules", END)
        .compile()

    const { result } = await graph.invoke({ prompt, providerIndex: -1, attempt: 0, reply: null, feedback: null, result: null })
    if (!result) throw new Error("Generator ended without a graph")
    return result
}
