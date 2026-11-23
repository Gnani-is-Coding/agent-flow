import { ReactFlowProvider } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect } from "react";
import Canvas from "@/components/canvas";
import ConfigPanel from "@/components/canvas/ConfigPanel";
import Palette from "@/components/canvas/Palette";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/lib/routes";
import useWorkflowStore, { type WorkflowRecord } from "@/store/workflowStore";
import { useShallow } from "zustand/shallow";

const NEW_WORKFLOW_ID = "new";
const DEFAULT_WORKFLOW_NAME = "Untitled workflow";
const WORKFLOWS_API = "/workflows";

interface WorkflowResponse {
    data: { workflow: WorkflowRecord };
}

export default function WorkflowEditor() {
    const router = useRouter();
    const routeId = typeof router.query.id === "string" ? router.query.id : undefined;
    const isNew = routeId === NEW_WORKFLOW_ID;

    const { workflow, loadWorkflow, setWorkflowMeta, resetWorkflow, isDirty, setIsDirty } = useWorkflowStore(useShallow(s => ({
        workflow: s.workflow,
        loadWorkflow: s.loadWorkflow,
        setWorkflowMeta: s.setWorkflowMeta,
        resetWorkflow: s.resetWorkflow,
        isDirty: s.isDirty,
        setIsDirty: s.setIsDirty
    })))

    const { request: getWorkflow, error: loadError } = useApi<WorkflowResponse>(`${WORKFLOWS_API}/${routeId}`, "get");
    const { request: createWorkflow, isLoading: isCreating, error: createError } = useApi<WorkflowResponse>(WORKFLOWS_API, "post");
    const { request: updateWorkflow, isLoading: isUpdating, error: updateError } = useApi<WorkflowResponse>(
        `${WORKFLOWS_API}/${workflow?.id}`,
        "put",
    );

    const handleDebouncedUpdates = async () => {
        const { nodes, edges } = useWorkflowStore.getState();

        const res = await updateWorkflow({ nodes, edges, version: workflow?.version, status: "DRAFT" });
        if (res) {
            setWorkflowMeta(res.data.workflow);
            setIsDirty(false)
        }
    }

    const isSaving = isCreating || isUpdating;
    const saveError = createError ?? updateError ?? loadError;
    const canSave = !isSaving && (isNew || workflow !== null);

    useEffect(() => {
        if (!routeId) return;
        if (isNew) {
            resetWorkflow();
            return;
        }
        // skip refetch right after first save swapped /new for the real id
        if (useWorkflowStore.getState().workflow?.id === routeId) return;

        let cancelled = false;
        getWorkflow().then((res) => {
            if (res && !cancelled) loadWorkflow(res.data.workflow);
        });
        return () => {
            cancelled = true;
        };
    }, [routeId, isNew, getWorkflow, loadWorkflow, resetWorkflow]);

    const handleSave = async (): Promise<void> => {
        const { nodes, edges } = useWorkflowStore.getState();

        if (!workflow) {
            const res = await createWorkflow({ name: DEFAULT_WORKFLOW_NAME, trigger: {}, nodes, edges });
            if (!res) return;
            setWorkflowMeta(res.data.workflow);
            await router.replace(`${ROUTES.workflows}/${res.data.workflow.id}`, undefined, { shallow: true });
            return;
        }

        handleDebouncedUpdates()
    };


    return (
        <div className="flex h-screen flex-col bg-neutral-50 dark:bg-neutral-950">
            <header className="flex shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex items-center gap-3">
                    <Link
                        href={ROUTES.dashboard}
                        className="rounded-lg px-2 py-1 text-sm text-neutral-600 transition hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                    >
                        ← Back
                    </Link>
                    <h1 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                        {workflow?.name ?? DEFAULT_WORKFLOW_NAME}
                    </h1>
                    {workflow && (
                        <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
                            {workflow.status.toLowerCase()} · v{workflow.version}
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-3">
                    {saveError && <p className="text-sm text-red-600 dark:text-red-400">{saveError}</p>}
                    <button
                        type="button"
                        disabled={!canSave}
                        onClick={handleSave}
                        className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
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
