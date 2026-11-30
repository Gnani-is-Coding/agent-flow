import type { WorkflowEdge, WorkflowNode } from "@agentflow/shared";
import { Background, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { nodeTypes } from "@/components/canvas/WorkflowNodeCard";

interface GraphPreviewPanelProps {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export function GraphPreviewPanel({ nodes, edges }: GraphPreviewPanelProps) {
  return (
    <div className="relative h-96 overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
      {nodes.length === 0 ? (
        <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
          Your generated workflow will appear here
        </p>
      ) : (
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          fitView
        >
          <Background />
        </ReactFlow>
      )}
    </div>
  );
}
