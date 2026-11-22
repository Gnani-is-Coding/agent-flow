import { isNodeKind, NODE_CATALOG } from "@/lib/nodeCatalog/catalog";
import useWorkflowStore from "@/store/workflowStore";
import { Background, Controls, ReactFlow, useReactFlow } from "@xyflow/react";
import type { DragEvent } from "react";
import { useShallow } from "zustand/shallow";
import { nodeTypes } from "./WorkflowNodeCard";

function Canvas() {
    const { nodes, edges, onNodesChange, onEdgesChange, onConnect, setNodes } = useWorkflowStore(
        useShallow((s) => ({
            nodes: s.nodes,
            edges: s.edges,
            onNodesChange: s.onNodesChange,
            onEdgesChange: s.onEdgesChange,
            onConnect: s.onConnect,
            setNodes: s.setNodes,
        })),
    );
    const { screenToFlowPosition } = useReactFlow();

    const handleOnDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const kind = e.dataTransfer.getData("application/agentflow");
        if (!isNodeKind(kind)) return;

        const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
        const entry = NODE_CATALOG[kind];
        setNodes({
            id: crypto.randomUUID(),
            type: entry.category,
            position,
            data: { kind, label: entry.label, config: {} },
        });
    };

    const handleOnDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
    };

    return (
        <div className="relative h-full min-w-0 flex-1">
            <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes} // contains all types of custom node components.
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onDrop={handleOnDrop}
                onDragOver={handleOnDragOver}
                fitView
            >
                <Background />
                <Controls />
            </ReactFlow>
            {nodes.length === 0 && (
                <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-neutral-500">
                    Drag a node from the left to start
                </p>
            )}
        </div>
    );
}

export default Canvas;
