import type { GeneratedGraph } from "@agentflow/shared"
import { Annotation, END, START, StateGraph } from "@langchain/langgraph"
import { parseReply } from "./parseReply.js"
import { SYSTEM_PROMPT } from "./prompt.js"
import type { Provider } from "./providers.js"
import { buildFromRules } from "./ruleBased.js"

const GeneratorState = Annotation.Root({
    prompt: Annotation<string>,
    nextProviderIndex: Annotation<number>,
    reply: Annotation<string | null>,
    result: Annotation<GeneratedGraph | null>,
})

type State = typeof GeneratorState.State
type Update = Partial<State>

function warn(provider: Provider, e: unknown): void {
    console.warn(`[generate] ${provider.source} failed, trying the next option:`, e instanceof Error ? e.message : e)
}

export async function runGenerator(prompt: string, providers: readonly Provider[]): Promise<GeneratedGraph> {
    async function callModel(state: State): Promise<Update> {
        const index = providers.findIndex((provider, i) => i >= state.nextProviderIndex && provider.isConfigured)
        const provider = providers[index]
        if (!provider) return { nextProviderIndex: providers.length, reply: null }

        try {
            return { nextProviderIndex: index + 1, reply: await provider.complete(SYSTEM_PROMPT, state.prompt) }
        } catch (e: unknown) {
            warn(provider, e)
            return { nextProviderIndex: index + 1, reply: null }
        }
    }

    function parse(state: State): Update {
        const provider = providers[state.nextProviderIndex - 1]
        if (!provider || state.reply === null) return { result: null }

        try {
            return { result: { ...parseReply(state.reply), source: provider.source } }
        } catch (e: unknown) {
            warn(provider, e)
            return { result: null }
        }
    }

    const useRules = (state: State): Update => ({ result: buildFromRules(state.prompt) })

    const nextOption = (state: State): "callModel" | "useRules" => (state.nextProviderIndex < providers.length ? "callModel" : "useRules")
    const afterCallModel = (state: State): "parse" | "callModel" | "useRules" => (state.reply === null ? nextOption(state) : "parse")
    const afterParse = (state: State): typeof END | "callModel" | "useRules" => (state.result ? END : nextOption(state))

    const graph = new StateGraph(GeneratorState)
        .addNode("callModel", callModel)
        .addNode("parse", parse)
        .addNode("useRules", useRules)
        .addEdge(START, "callModel")
        .addConditionalEdges("callModel", afterCallModel, ["parse", "callModel", "useRules"])
        .addConditionalEdges("parse", afterParse, ["callModel", "useRules", END])
        .addEdge("useRules", END)
        .compile()

    const { result } = await graph.invoke({ prompt, nextProviderIndex: 0, reply: null, result: null })
    if (!result) throw new Error("Generator ended without a graph")
    return result
}
