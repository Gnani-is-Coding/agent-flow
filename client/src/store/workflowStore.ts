import { create } from "zustand";
import {
    addEdge,
    type Edge,
    type OnConnect,
    type OnEdgesChange,
    type OnNodesChange,
} from "@xyflow/react";
import type { ConfigValue, WorkflowNode } from "@/lib/nodeCatalog/types";

export type WorkflowStatus = "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";

export interface WorkflowMeta {
    id: string;
    name: string;
    description: string | null;
    status: WorkflowStatus;
    version: number;
    tags: string[];
    createdAt: string;
    updatedAt: string;
}

export interface WorkflowRecord extends WorkflowMeta {
    nodes: WorkflowNode[];
    edges: Edge[];
}

interface WorkflowState {
    // graph lives in nodes/edges, not here: React Flow edits those arrays directly
    workflow: WorkflowMeta | null;
    nodes: WorkflowNode[];
    edges: Edge[];
    onNodesChange: OnNodesChange<WorkflowNode>;
    onEdgesChange: OnEdgesChange;
    onConnect: OnConnect;
    addNode: (node: WorkflowNode) => void;
    updateNodeConfig: (id: string, key: string, value: ConfigValue) => void;
    loadWorkflow: (record: WorkflowRecord) => void;
    setWorkflowMeta: (record: WorkflowRecord) => void;
    resetWorkflow: () => void;
    isDirty: boolean;
    setIsDirty: (value: boolean) => void;
}

const toMeta = ({ nodes: _nodes, edges: _edges, ...meta }: WorkflowRecord): WorkflowMeta => meta;

const useWorkflowStore = create<WorkflowState>((set, get) => ({
    workflow: null,
    nodes: [],
    edges: [],
    onNodesChange: (changes) => {
        get().setIsDirty(true)
        set({ nodes: changes.applyTo(get().nodes) })
    },
    onEdgesChange: (changes) => {
        get().setIsDirty(true)
        set({ edges: changes.applyTo(get().edges) })
    },
    onConnect: (connection) => {
        get().setIsDirty(true)
        set({ edges: addEdge(connection, get().edges) })
    },
    addNode: (node) => {
        get().setIsDirty(true)
        set({ nodes: [...get().nodes, node] })
    },
    updateNodeConfig: (id, key, value) => {
        get().setIsDirty(true)
        set({
            nodes: get().nodes.map((n) =>
                n.id === id ? { ...n, data: { ...n.data, config: { ...n.data.config, [key]: value } } } : n,
            ),
        })
    },
    loadWorkflow: (record) => set({ workflow: toMeta(record), nodes: record.nodes, edges: record.edges }),
    setWorkflowMeta: (record) => set({ workflow: toMeta(record) }),
    resetWorkflow: () => set({ workflow: null, nodes: [], edges: [] }),
    isDirty: false,
    setIsDirty: (value) => set({ isDirty: value })

}));

export default useWorkflowStore;
