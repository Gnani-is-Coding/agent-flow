import { create } from "zustand";
import {
    addEdge,
    type Edge,
    type OnConnect,
    type OnEdgesChange,
    type OnNodesChange,
} from "@xyflow/react";
import type { ConfigValue, WorkflowNode } from "@/lib/nodeCatalog/types";

interface WorkflowState {
    nodes: WorkflowNode[];
    edges: Edge[];
    onNodesChange: OnNodesChange<WorkflowNode>;
    onEdgesChange: OnEdgesChange;
    onConnect: OnConnect;
    setNodes: (node: WorkflowNode) => void;
    setEdges: (edge: Edge) => void;
    updateNodeConfig: (id: string, key: string, value: ConfigValue) => void;
    setGraph: (nodes: WorkflowNode[], edges: Edge[]) => void;
}

const useWorkflowStore = create<WorkflowState>((set, get) => ({
    nodes: [],
    edges: [],
    onNodesChange: (changes) => set({ nodes: changes.applyTo(get().nodes) }),
    onEdgesChange: (changes) => set({ edges: changes.applyTo(get().edges) }),
    onConnect: (connection) => set({ edges: addEdge(connection, get().edges) }),
    setNodes: (node) => set({ nodes: [...get().nodes, node] }),
    setEdges: (edge) => set({ edges: [...get().edges, edge] }),
    updateNodeConfig: (id, key, value) =>
        set({
            nodes: get().nodes.map((n) =>
                n.id === id ? { ...n, data: { ...n.data, config: { ...n.data.config, [key]: value } } } : n,
            ),
        }),
    setGraph: (nodes, edges) => set({ nodes, edges }),
}));

export default useWorkflowStore;
