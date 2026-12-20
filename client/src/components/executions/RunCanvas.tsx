import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import { Background, Controls, ReactFlow, type Edge } from "@xyflow/react";
import type { NodeRunInfo, WorkflowSnapshot } from "@agentflow/shared";
import { runNodeTypes, type RunFlowNode } from "./RunNodeCard";

const NOT_STARTED: NodeRunInfo = { state: "waiting", attempts: 0 };

interface RunCanvasProps {
  snapshot: WorkflowSnapshot;
  states: Record<string, NodeRunInfo>;
  selectedNodeId: string | null;
  onSelect: (nodeId: string) => void;
}

export function RunCanvas({ snapshot, states, selectedNodeId, onSelect }: RunCanvasProps) {
  const nodes = useMemo<RunFlowNode[]>(
    () =>
      snapshot.nodes.map((node) => ({
        id: node.id,
        type: "run",
        position: node.position,
        draggable: false,
        selected: node.id === selectedNodeId,
        data: { label: node.data.label, kind: node.data.kind, category: node.type, run: states[node.id] ?? NOT_STARTED },
      })),
    [snapshot, states, selectedNodeId],
  );

  const edges = useMemo<Edge[]>(
    () =>
      snapshot.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        animated: states[edge.target]?.state === "running",
      })),
    [snapshot, states],
  );

  return (
    <div className="h-80 overflow-hidden rounded-2xl border border-neutral-200 bg-white md:h-[28rem] dark:border-neutral-800 dark:bg-neutral-900">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={runNodeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        onNodeClick={(_, node) => onSelect(node.id)}
        fitView
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
