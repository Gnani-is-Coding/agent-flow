import type { WorkflowNode } from "@agentflow/shared"
import { Annotation, END, START, StateGraph } from "@langchain/langgraph"
import { prisma } from "../config/db.js"
import type { Prisma } from "../generated/prisma/client.js"
import { execute } from "./agents/executionAgent.js"
import { record } from "./agents/monitoringAgent.js"
import { classifyError, decide, type ErrorKind } from "./agents/recoveryAgent.js"
import { validate } from "./agents/validationAgent.js"
import { isStillRunning, startRun, stopped, toJson, type OrchestratorDeps } from "./runExecution.js"
import { moveStatus } from "./transitions.js"

// LangGraph stops a run after 25 steps by default; a long workflow with retries needs more
const MAX_GRAPH_STEPS = 500

interface Failure {
    kind: ErrorKind
    message: string
}

const EngineState = Annotation.Root({
    executionId: Annotation<string>,
    userId: Annotation<string>,
    order: Annotation<WorkflowNode[]>,
    index: Annotation<number>,
    input: Annotation<Prisma.JsonValue>,
    attempt: Annotation<number>,
    failure: Annotation<Failure | null>,
    halted: Annotation<boolean>,
})

type State = typeof EngineState.State
type Update = Partial<State>

// What problem or extra advantage this LangGraph approach is giving us right now ?
// Right now: almost none. The flow is fixed order + retry, same as the hand-rolled engine; resume uses the DB (completedOutputs), not LangGraph.
// LangGraph pays off when we need: saved state after every step (checkpointer) to resume mid-graph, interrupt() to wait for human approval,
// parallel branches that merge state safely, AI-driven loops (model picks next step), and step-by-step streaming / replay for debugging.
// Rule: fixed steps, no pauses = hand-rolled loop is enough; AI decides next step, human approvals, or long runs = LangGraph.

export async function runWithGraph(executionId: string, deps: OrchestratorDeps): Promise<void> {
    const planNode = (state: State): Promise<Update> => startRun(state.executionId, "langgraph")

    async function executeNode(state: State): Promise<Update> {
        const node = state.order[state.index]
        if (!node) return { halted: true }

        if (!(await isStillRunning(state.executionId))) {
            await stopped(state.executionId, node)
            return { halted: true }
        }

        await prisma.execution.update({ where: { id: state.executionId }, data: { currentNodeId: node.id } })
        try {
            validate(node)
            const output = await execute(node, state.input, { userId: state.userId }, deps.handlers)
            await record(state.executionId, "EXECUTION", { nodeId: node.id, eventType: "NODE_COMPLETED", message: `${node.data.label} done`, metadata: output })
            return { input: output, index: state.index + 1, attempt: 0, failure: null }
        } catch (e: unknown) {
            return { failure: { kind: classifyError(e), message: e instanceof Error ? e.message : String(e) } }
        }
    }

    async function recoverNode(state: State): Promise<Update> {
        const node = state.order[state.index]
        const { failure, attempt, executionId: id } = state
        if (!node || !failure) return { halted: true }

        const { kind, message } = failure
        const decision = decide(kind, attempt, deps.random)

        if (decision.action === "escalate") {
            await record(id, "RECOVERY", { nodeId: node.id, eventType: "ESCALATED", message, metadata: { kind, attempt } })
            await moveStatus(id, "FAILED", { error: { nodeId: node.id, kind, message }, finishedAt: new Date() })
            return { halted: true }
        }

        await record(id, "RECOVERY", { nodeId: node.id, eventType: "NODE_RETRYING", message, metadata: { kind, attempt, delayMs: decision.delayMs } })
        await moveStatus(id, "RETRYING", { retryCount: { increment: 1 } })
        await deps.sleep(decision.delayMs)
        if (!(await moveStatus(id, "RUNNING"))) {
            await stopped(id, node)
            return { halted: true }
        }
        return { attempt: attempt + 1, failure: null }
    }

    async function finishNode(state: State): Promise<Update> {
        await moveStatus(state.executionId, "COMPLETED", { output: toJson(state.input), currentNodeId: null, finishedAt: new Date() })
        return {}
    }

    const hasNodesLeft = (state: State): boolean => state.index < state.order.length
    const afterPlan = (state: State): "execute" | "finish" => (hasNodesLeft(state) ? "execute" : "finish")
    const afterRecover = (state: State): "execute" | typeof END => (state.halted ? END : "execute")
    const afterExecute = (state: State): "recover" | "execute" | "finish" | typeof END => {
        if (state.halted) return END
        if (state.failure) return "recover"
        return afterPlan(state)
    }

    const graph = new StateGraph(EngineState)
        .addNode("plan", planNode)
        .addNode("execute", executeNode)
        .addNode("recover", recoverNode)
        .addNode("finish", finishNode)
        .addEdge(START, "plan")
        .addConditionalEdges("plan", afterPlan, ["execute", "finish"])
        .addConditionalEdges("execute", afterExecute, ["recover", "execute", "finish", END])
        .addConditionalEdges("recover", afterRecover, ["execute", END])
        .addEdge("finish", END)
        .compile()

    await graph.invoke({ executionId, userId: "", index: 0, input: null, attempt: 0, failure: null, halted: false }, { recursionLimit: MAX_GRAPH_STEPS })
}
