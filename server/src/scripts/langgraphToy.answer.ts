import assert from "node:assert/strict"
import { Annotation, END, START, StateGraph } from "@langchain/langgraph"

const MAX_ATTEMPTS = 3
const FAILURES_BEFORE_SUCCESS = 2

const State = Annotation.Root({
    steps: Annotation<string[]>,
    attempt: Annotation<number>,
    error: Annotation<string | null>,
    output: Annotation<string | null>,
    trail: Annotation<string[]>({ reducer: (old, added) => [...old, ...added], default: () => [] }),
})

type ToyState = typeof State.State

function plan(): Partial<ToyState> {
    return { steps: ["fetch lead"], attempt: 0, trail: ["plan"] }
}

function execute(state: ToyState): Partial<ToyState> {
    if (state.attempt < FAILURES_BEFORE_SUCCESS) return { error: "TRANSIENT", trail: ["execute:failed"] }
    return { error: null, output: `${state.steps[0]} done`, trail: ["execute:ok"] }
}

function recover(state: ToyState): Partial<ToyState> {
    return { attempt: state.attempt + 1, trail: ["recover"] }
}

const afterExecute = (state: ToyState): "recover" | typeof END => (state.error ? "recover" : END)
const afterRecover = (state: ToyState): "execute" | typeof END => (state.attempt < MAX_ATTEMPTS ? "execute" : END)

const graph = new StateGraph(State)
    .addNode("plan", plan)
    .addNode("execute", execute)
    .addNode("recover", recover)
    .addEdge(START, "plan")
    .addEdge("plan", "execute")
    .addConditionalEdges("execute", afterExecute, ["recover", END])
    .addConditionalEdges("recover", afterRecover, ["execute", END])
    .compile()

const result = await graph.invoke({})

process.stdout.write(`${result.trail.join(" -> ")}\noutput: ${result.output}\n`)

assert.deepEqual(result.trail, ["plan", "execute:failed", "recover", "execute:failed", "recover", "execute:ok"])
assert.equal(result.output, "fetch lead done")
