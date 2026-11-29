import { ReactFlowProvider, type Edge } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useEffectEvent, useRef } from "react";
import Canvas from "@/components/canvas";
import ConfigPanel from "@/components/canvas/ConfigPanel";
import Palette from "@/components/canvas/Palette";
import { useApi } from "@/hooks/useApi";
import { useOnline } from "@/hooks/useOnline";
import { ROUTES } from "@/lib/routes";
import useWorkflowStore, { type WorkflowRecord } from "@/store/workflowStore";
import { useShallow } from "zustand/shallow";
import type { WorkflowNode } from "@/lib/nodeCatalog/types";
import debounce from "@/utils/debounce";

const NEW_WORKFLOW_ID = "new";
const DEFAULT_WORKFLOW_NAME = "Untitled workflow";
const WORKFLOWS_API = "/workflows";
const AUTOSAVE_DELAY_MS = 1500;

interface WorkflowResponse {
    data: { workflow: WorkflowRecord };
}

const graphKey = (nodes: WorkflowNode[], edges: Edge[]): string => JSON.stringify([
    nodes.map(({ id, position, data }) => [id, position, data]),
    edges.map(({ id, source, target }) => [id, source, target]),
]);

export default function WorkflowEditor() {
    const router = useRouter();
    const routeId = typeof router.query.id === "string" ? router.query.id : undefined;

    const { workflow, loadWorkflow, setWorkflowMeta, resetWorkflow } = useWorkflowStore(useShallow(s => ({
        workflow: s.workflow,
        loadWorkflow: s.loadWorkflow,
        setWorkflowMeta: s.setWorkflowMeta,
        resetWorkflow: s.resetWorkflow,
    })))

    const { request: getWorkflow, isLoading: isFetching, error: loadError } = useApi<WorkflowResponse>(`${WORKFLOWS_API}/${routeId}`, "get");
    const { request: createWorkflow, isLoading: isCreating, error: createError } = useApi<WorkflowResponse>(WORKFLOWS_API, "post");
    const { request: updateWorkflow, isLoading: isUpdating, error: updateError } = useApi<WorkflowResponse>(
        `${WORKFLOWS_API}/${workflow?.id}`,
        "put",
    );

    const isNew = routeId === NEW_WORKFLOW_ID;
    const isSaving = isCreating || isUpdating;
    const saveError = createError ?? updateError ?? loadError;
    const canSave = !isSaving && (isNew || workflow !== null);


    const putGraph = async (): Promise<boolean> => {
        const { workflow: current, nodes, edges } = useWorkflowStore.getState();
        if (!current) return false;

        const res = await updateWorkflow({ nodes, edges, version: current.version, status: current.status });
        if (res) setWorkflowMeta(res.data.workflow);
        return res !== null;
    };

    const adoptServerVersion = async (): Promise<WorkflowRecord | null> => {
        const server = (await getWorkflow())?.data.workflow;
        if (!server || server.id !== useWorkflowStore.getState().workflow?.id) return null;
        setWorkflowMeta(server);
        return server;
    };

    const handleUpdateWorkflow = async (): Promise<void> => {
        if (await putGraph()) return;
        // ponytail: local graph wins after a failed save; prompt or merge if multi-tab editing matters
        if (await adoptServerVersion()) await putGraph();
    };

    const autosave = useEffectEvent((retryLater: () => void): void => {
        if (isUpdating || isFetching) {
            retryLater();
            return;
        }
        void handleUpdateWorkflow();
    });

    const syncOnReconnect = useEffectEvent(async (): Promise<void> => {
        if (!workflow || isUpdating || isFetching) return;
        const server = await adoptServerVersion();
        const { nodes, edges } = useWorkflowStore.getState();
        if (server && graphKey(nodes, edges) !== graphKey(server.nodes, server.edges)) await putGraph();
    });

    const isOnline = useOnline();
    const wasOffline = useRef(false);
    useEffect(() => {
        if (!isOnline) {
            wasOffline.current = true;
            return;
        }
        if (!wasOffline.current) return;
        wasOffline.current = false;
        void syncOnReconnect();
    }, [isOnline]);

    const handleSave = async (): Promise<void> => {
        const { nodes, edges } = useWorkflowStore.getState();

        if (!workflow) {
            const res = await createWorkflow({ name: DEFAULT_WORKFLOW_NAME, trigger: {}, nodes, edges });
            if (!res) return;
            setWorkflowMeta(res.data.workflow);
            await router.replace(`${ROUTES.workflows}/${res.data.workflow.id}`, undefined, { shallow: true });
            return;
        }

        handleUpdateWorkflow()
    };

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

    useEffect(() => {
        let mounted = true;
        // using plain autosave() will result in stale values inside the function, could add those variables in dep array, but
        // it would break existing flows, like subcrobing again and again etc.  
        const { debounceSync, flushSync } = debounce(() => autosave(retryLater), AUTOSAVE_DELAY_MS);
        // after unmount the editor's state is frozen, so a retry would never see the save finish
        const retryLater = (): void => {
            if (mounted) debounceSync();
        };

        const unsubscribe = useWorkflowStore.subscribe((cur, prev) => {
            const isSameWorkflow = cur.workflow !== null && cur.workflow.id === prev.workflow?.id;
            if (isSameWorkflow && graphKey(cur.nodes, cur.edges) !== graphKey(prev.nodes, prev.edges)) debounceSync();
        });

        return () => {
            mounted = false;
            unsubscribe();
            flushSync();
        };
    }, []);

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
                    {!isOnline && (
                        <span
                            role="status"
                            className="rounded-md bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                        >
                            Offline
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
