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
    // editable title, kept apart from workflow.name so a save response can't overwrite what is being typed
    name: string;
    setName: (name: string) => void;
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
}

const toMeta = ({ nodes: _nodes, edges: _edges, ...meta }: WorkflowRecord): WorkflowMeta => meta;

export const DEFAULT_WORKFLOW_NAME = "Untitled workflow";

const useWorkflowStore = create<WorkflowState>((set, get) => ({
    workflow: null,
    name: DEFAULT_WORKFLOW_NAME,
    setName: (name) => set({ name }),
    nodes: [],
    edges: [],
    onNodesChange: (changes) => {
        set({ nodes: changes.applyTo(get().nodes) })
    },
    onEdgesChange: (changes) => {

        set({ edges: changes.applyTo(get().edges) })
    },
    onConnect: (connection) => {

        set({ edges: addEdge(connection, get().edges) })
    },
    addNode: (node) => {

        set({ nodes: [...get().nodes, node] })
    },
    updateNodeConfig: (id, key, value) => {

        set({
            nodes: get().nodes.map((n) =>
                n.id === id ? { ...n, data: { ...n.data, config: { ...n.data.config, [key]: value } } } : n,
            ),
        })
    },
    loadWorkflow: (record) => set({ workflow: toMeta(record), name: record.name, nodes: record.nodes, edges: record.edges }),
    setWorkflowMeta: (record) => set({ workflow: toMeta(record) }),
    resetWorkflow: () => set({ workflow: null, name: DEFAULT_WORKFLOW_NAME, nodes: [], edges: [] })

}));

export default useWorkflowStore;
