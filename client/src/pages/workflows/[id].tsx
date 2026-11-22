import { ReactFlowProvider, type Edge } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import Canvas from "@/components/canvas";
import ConfigPanel from "@/components/canvas/ConfigPanel";
import Palette from "@/components/canvas/Palette";
import { ROUTES } from "@/lib/routes";
import { useApi } from "@/hooks/useApi";
import useWorkflowStore from "@/store/workflowStore";
import { useEffect } from "react";
import { useRouter } from "next/router";
import type { WorkflowNode } from "@/lib/nodeCatalog/types";

const DEFAULT_WORKFLOW_NAME = "Untitled workflow";

interface WorkflowResponse {
    data: { workflow: { name: string; nodes: WorkflowNode[]; edges: Edge[]; version: number } };
}

export default function WorkflowEditor() {
    const nodes = useWorkflowStore((s) => s.nodes)
    const edges = useWorkflowStore((s) => s.edges)
    const setGraph = useWorkflowStore((s) => s.setGraph)
    const { isReady, query } = useRouter()

    const { request: saveWorkflow, isLoading: isSaving, error: saveError } = useApi("/workflows", "put")
    const { request: getWorkflow, data: workflowData } = useApi<WorkflowResponse>(`/workflows/${query.id}`, "get")
    const workflowName = workflowData?.data.workflow.name ?? DEFAULT_WORKFLOW_NAME

    const handleSaveWorkflow = (): void => {
        // #TODO:
        // - Add support for multiple workflows with own triggers or one.
        // - Sync the backend and frontend wth the workflow ID,on creating a new workflow from FE.

        saveWorkflow({ id: query.id, name: workflowName, trigger: {}, nodes, edges })
    }

    useEffect(() => {
        if (!isReady) return
        getWorkflow().then((res) => {
            if (res) setGraph(res.data.workflow.nodes, res.data.workflow.edges)
        })
    }, [isReady, getWorkflow, setGraph])

    return (
        <div className="flex h-screen flex-col bg-neutral-50 dark:bg-neutral-950">
            <header className="flex shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex items-center gap-3">
                    <Link
                        href={ROUTES.workflows}
                        className="rounded-lg px-2 py-1 text-sm text-neutral-600 transition hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                    >
                        ← Workflows
                    </Link>
                    <h1 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{workflowName}</h1>
                </div>
                <div className="flex items-center gap-3">
                    {saveError && <p className="text-sm text-red-600 dark:text-red-400">{saveError}</p>}
                    <button
                        type="button"
                        disabled={isSaving}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
                        onClick={handleSaveWorkflow}
                    >
                        {isSaving ? "Saving…" : "Save"}
                    </button>
                </div>
            </header>

            <ReactFlowProvider>
                <div className="flex min-h-0 flex-1">
                    <Palette />
                    <Canvas />
                    <ConfigPanel />
                </div>
            </ReactFlowProvider>
        </div>
    );
}
