import "@xyflow/react/dist/style.css";
import { useEffect, useMemo } from "react";
import { Background, Controls, ReactFlow, useNodesState, type Edge } from "@xyflow/react";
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
  const built = useMemo<RunFlowNode[]>(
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
  const [nodes, setNodes, onNodesChange] = useNodesState<RunFlowNode>(built);

  // keep React Flow's measured sizes: a node without them stays hidden
  useEffect(() => {
    setNodes((current) => built.map((node) => ({ ...current.find((old) => old.id === node.id), ...node })));
  }, [built, setNodes]);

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
        onNodesChange={onNodesChange}
        edges={edges}
        nodeTypes={runNodeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        onNodeClick={(_, node) => onSelect(node.id)}
        fitView
        fitViewOptions={{ maxZoom: 1 }}
      >
        <Background />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
