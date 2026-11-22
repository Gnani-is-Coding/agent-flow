import { isNodeKind, NODE_CATALOG } from '@/lib/nodeCatalog/catalog';
import useWorkflowStore from '@/store/workflowStore';
import { Background, ReactFlow, useReactFlow } from '@xyflow/react'
import React, { DragEvent } from 'react'
import { useShallow } from 'zustand/shallow';
import { nodeTypes } from './WorkflowNodeCard';
import { uuid } from 'zod';

function Canvas() {
    const { nodes, edges, onNodesChange, onEdgesChange, onConnect, setNodes } = useWorkflowStore(
        useShallow((s) => ({
            nodes: s.nodes,
            edges: s.edges,
            onNodesChange: s.onNodesChange,
            onEdgesChange: s.onEdgesChange,
            onConnect: s.onConnect,
            setNodes: s.setNodes
        })),
    );
    const { screenToFlowPosition } = useReactFlow()

    const handleOnDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        const kind = e.dataTransfer.getData("application/agentflow")
        if (!isNodeKind(kind)) return

        const position = screenToFlowPosition({ x: e.clientX, y: e.clientY })
        const entry = NODE_CATALOG[kind]
        setNodes({
            id: crypto.randomUUID(),
            type: entry.category,
            position,
            data: { kind, label: entry.label, config: {} },
        })
    }

    const handleOnDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = "move"
    }
    return (
        <div className="h-screen w-full">
            <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={nodeTypes} // for custom nodes styling.
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                fitView
                onDrop={handleOnDrop}
                onDragOver={handleOnDragOver}
            >
                <Background />
            </ReactFlow>
        </div>
    )
}

export default Canvas