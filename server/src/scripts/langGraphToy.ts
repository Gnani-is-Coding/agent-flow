import { Annotation, END, START, StateGraph } from "@langchain/langgraph";


const state = Annotation.Root({ count: Annotation<number> })

function addOne(state) {
    return { count: state.count + 1 }
}

const graph = new StateGraph(state).addNode("addOne", addOne).addEdge(START, "addOne").addNode("addOne", addOne).addEdge("addOne", END).compile()

const result = await graph.invoke({ count: 5 })

console.log({ result })

