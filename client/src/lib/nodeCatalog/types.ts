import type { Node } from "@xyflow/react";
import type { NodeCategory, WorkflowNode } from "@agentflow/shared";

export type CanvasNode = Node<WorkflowNode["data"], NodeCategory>;
