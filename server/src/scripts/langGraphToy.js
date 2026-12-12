"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var langgraph_1 = require("@langchain/langgraph");
var state = langgraph_1.Annotation.Root({ count: (langgraph_1.Annotation) });
function addOne(state) {
    return { count: state.count + 1 };
}
var graph = new langgraph_1.StateGraph(state).addNode("addOne", addOne).addEdge(langgraph_1.START, "addOne").addNode("addOne", addOne).addEdge("addOne", langgraph_1.END).compile();
var result = await graph.invoke({ count: 5 });
console.log({ result: result });
