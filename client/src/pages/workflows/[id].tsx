import { ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import Canvas from "@/components/canvas";
import ConfigPanel from "@/components/canvas/ConfigPanel";
import Palette from "@/components/canvas/Palette";
import { ROUTES } from "@/lib/routes";
import api from "@/lib/api";
import { useApi } from "@/hooks/useApi";
import useWorkflowStore from "@/store/workflowStore";

export default function WorkflowEditor() {
    const nodes = useWorkflowStore((s) => s.nodes)
    const { request: saveWorkflows, isLoading: isSaving } = useApi("/workflows", "post")


    const handleSaveWorkflow = () => {
        // #TODO: Add compatibility to create multiple workflows with in the same canvas, with its own triggers or a single ???
        console.log( ...nodes )
        saveWorkflows(...nodes)
    }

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
                    <h1 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">Untitled workflow</h1>
                </div>
                <button
                    type="button"
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
                    onClick={handleSaveWorkflow}
                >
                    Save
                </button>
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
