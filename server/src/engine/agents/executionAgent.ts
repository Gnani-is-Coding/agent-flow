import type { NodeKind, WorkflowNode } from "@agentflow/shared"
import type { Prisma } from "../../generated/prisma/client.js"
import { handlers, type NodeContext, type NodeHandler, type NodeOutput } from "../handlers.js"

export type HandlerMap = Record<NodeKind, NodeHandler>

export function execute(node: WorkflowNode, input: Prisma.JsonValue, context: NodeContext, handlerMap: HandlerMap = handlers): Promise<NodeOutput> {
    return handlerMap[node.data.kind](node.data.config, input, context)
}
