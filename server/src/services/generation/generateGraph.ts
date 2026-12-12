import type { WorkflowNode } from "@agentflow/shared";
import { Annotation, END, StateGraph } from "@langchain/langgraph";
import { PROVIDERS } from "./providers.js";
import { buildFromRules } from "./ruleBased.js";
import { SYSTEM_PROMPT } from "./prompt.js";
import { parseReply } from "./generate.js";



const state = Annotation.Root({
    prompt: Annotation<string>,
    currentProviderIndex: Annotation<number>,
    modelResponse: Annotation<string>,
    result: Annotation<WorkflowNode>
})

function callModel(state) {
    if (state.currentProviderIndex ?? 1 >= PROVIDERS.length) {
        const response = buildFromRules(state.prompt)
    }
    try {
        const responseGraph = parseReply(await PROVIDERS[state.currentProviderindex]?.complete(SYSTEM_PROMPT, state.prompt))
        return { currentProviderIndex: state.currentProviderIndex + 1, modelResponse: responseGraph, success: true }
    } catch {
        return { currentProviderIndex: state.currentProviderIndex + 1, success: false }
    }
}

const afterCallModel = (state) => {
    state.success ? END : "callModel"
}

const graph = new StateGraph(state)
    .addNode("callModel", callModel)
    .addConditionalEdges("callModel", afterCallModel, [callModel, END])


const result = await graph.invoke({})
