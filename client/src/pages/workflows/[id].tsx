import { MAX_WORKFLOW_NAME_LENGTH, type ApiSuccess, type ExecutionListItem, type ExecutionRecord, type Paginated, type WorkflowRecord } from "@agentflow/shared";
import { ReactFlowProvider, type Edge } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useEffectEvent, useRef } from "react";
import Canvas from "@/components/canvas";
import ConfigPanel from "@/components/canvas/ConfigPanel";
import Palette from "@/components/canvas/Palette";
import { RetryButton, isRetryable } from "@/components/executions/ExecutionTable";
import { ExecutionStatusBadge } from "@/components/executions/Timeline";
import { StatusBadge } from "@/components/StatusBadge";
import { useApi } from "@/hooks/useApi";
import { useOnline } from "@/hooks/useOnline";
import { ROUTES } from "@/lib/routes";
import useWorkflowStore, { DEFAULT_WORKFLOW_NAME } from "@/store/workflowStore";
import { useShallow } from "zustand/shallow";
import type { CanvasNode } from "@/lib/nodeCatalog/types";
import debounce from "@/utils/debounce";

const NEW_WORKFLOW_ID = "new";
const WORKFLOWS_API = "/workflows";
const AUTOSAVE_DELAY_MS = 1500;

type WorkflowResponse = ApiSuccess<{ workflow: WorkflowRecord }>;
type ExecutionResponse = ApiSuccess<{ execution: ExecutionRecord }>;
type ExecutionListResponse = ApiSuccess<Paginated<ExecutionListItem>>;

const graphKey = (nodes: CanvasNode[], edges: Edge[]): string => JSON.stringify([
    nodes.map(({ id, position, data }) => [id, position, data]),
    edges.map(({ id, source, target }) => [id, source, target]),
]);

export default function WorkflowEditor() {
    const router = useRouter();
    const routeId = typeof router.query.id === "string" ? router.query.id : undefined;

    const { workflow, name, setName, loadWorkflow, setWorkflowMeta, resetWorkflow } = useWorkflowStore(useShallow(s => ({
        workflow: s.workflow,
        name: s.name,
        setName: s.setName,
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

    const { request: executeWorkflow, isLoading: isStarting, error: runError } = useApi<ExecutionResponse>(
        `${WORKFLOWS_API}/${workflow?.id}/execute`,
        "post",
    );

    const hasWorkflow = Boolean(workflow?.id);
    const { data: lastRunData, error: lastRunError, request: loadLastRun } = useApi<ExecutionListResponse>(
        `/executions?workflowId=${workflow?.id ?? ""}&limit=1`,
        "get",
    );
    const lastRun = lastRunData?.data.items[0] ?? null;

    const isNew = routeId === NEW_WORKFLOW_ID;
    const isSaving = isCreating || isUpdating;
    const saveError = createError ?? updateError ?? loadError ?? runError;
    const canSave = !isSaving && (isNew || workflow !== null);


    const putGraph = async (): Promise<boolean> => {
        const { workflow: current, name: title, nodes, edges } = useWorkflowStore.getState();
        if (!current) return false;

        const res = await updateWorkflow({
            name: title.trim() || current.name,
            nodes,
            edges,
            version: current.version,
            status: current.status,
        });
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

    const isMounted = useRef(true);

    useEffect(() => {
        if (hasWorkflow) void loadLastRun();
    }, [hasWorkflow, loadLastRun]);

    const handleSave = async (): Promise<void> => {
        const { workflow: current, name: title, nodes, edges } = useWorkflowStore.getState();
        if (current) return handleUpdateWorkflow();
        if (!isNew) return;

        const res = await createWorkflow({ name: title.trim() || DEFAULT_WORKFLOW_NAME, trigger: {}, nodes, edges });
        if (!res) return;
        setWorkflowMeta(res.data.workflow);
        // a save flushed while leaving must not pull the user back into the editor
        if (isMounted.current) await router.replace(`${ROUTES.workflows}/${res.data.workflow.id}`, undefined, { shallow: true });
    };

    const handleRun = async (): Promise<void> => {
        await handleSave();
        const res = await executeWorkflow({});
        if (res) await router.push(`${ROUTES.executions}/${res.data.execution.id}`);
    };

    const autosave = useEffectEvent((retryLater: () => void): void => {
        if (isSaving || isFetching) {
            retryLater();
            return;
        }
        if (!useWorkflowStore.getState().name.trim()) return;
        void handleSave();
    });

    const syncOnReconnect = useEffectEvent(async (): Promise<void> => {
        if (!workflow || isSaving || isFetching) return;
        const server = await adoptServerVersion();
        if (!server) return;
        const { name: title, nodes, edges } = useWorkflowStore.getState();
        const isBehind = title.trim() !== server.name || graphKey(nodes, edges) !== graphKey(server.nodes, server.edges);
        if (isBehind) await putGraph();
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
        isMounted.current = true;
        // using plain autosave() will result in stale values inside the function, could add those variables in dep array, but
        // it would break existing flows, like subcrobing again and again etc.  
        const { debounceSync, flushSync } = debounce(() => autosave(retryLater), AUTOSAVE_DELAY_MS);
        // after unmount the editor's state is frozen, so a retry would never see the save finish
        const retryLater = (): void => {
            if (mounted) debounceSync();
        };

        const unsubscribe = useWorkflowStore.subscribe((cur, prev) => {
            // both undefined means the same not-yet-created workflow
            const isSameWorkflow = cur.workflow?.id === prev.workflow?.id;
            const hasChanged = cur.name !== prev.name || graphKey(cur.nodes, cur.edges) !== graphKey(prev.nodes, prev.edges);
            if (isSameWorkflow && hasChanged) debounceSync();
        });

        return () => {
            mounted = false;
            isMounted.current = false;
            unsubscribe();
            flushSync();
        };
    }, []);

    return (
        <div className="flex h-screen flex-col bg-neutral-50 dark:bg-neutral-950">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900">
                <div className="flex flex-wrap items-center gap-3">
                    <Link
                        href={ROUTES.dashboard}
                        className="rounded-lg px-2 py-1 text-sm text-neutral-600 transition hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
                    >
                        ← Back
                    </Link>
                    <input
                        aria-label="Workflow name"
                        value={name}
                        maxLength={MAX_WORKFLOW_NAME_LENGTH}
                        disabled={!isNew && !workflow}
                        onChange={(e) => setName(e.target.value)}
                        onBlur={() => setName(name.trim() || workflow?.name || DEFAULT_WORKFLOW_NAME)}
                        onKeyDown={(e) => {
                            if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        className="field-sizing-content min-w-32 max-w-md rounded-md border border-transparent bg-transparent px-2 py-1 text-base font-semibold text-neutral-900 outline-none transition hover:border-neutral-300 focus:border-indigo-500 dark:text-neutral-100 dark:hover:border-neutral-700"
                    />
                    {workflow && <StatusBadge status={workflow.status} version={workflow.version} />}
                    {!isOnline && (
                        <span
                            role="status"
                            className="rounded-md bg-amber-100 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                        >
                            Offline
                        </span>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    {lastRun && (
                        <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
                            <Link href={`${ROUTES.executions}/${lastRun.id}`} className="flex items-center gap-2 hover:underline">
                                Last run <ExecutionStatusBadge status={lastRun.status} />
                            </Link>
                            {isRetryable(lastRun.status) && <RetryButton executionId={lastRun.id} />}
                        </div>
                    )}
                    {lastRunError && <p className="text-xs text-red-600 dark:text-red-400">{lastRunError}</p>}
                    {saveError && <p className="text-sm text-red-600 dark:text-red-400">{saveError}</p>}
                    <button
                        type="button"
                        disabled={!workflow || isSaving || isStarting}
                        onClick={handleRun}
                        className="rounded-lg border border-indigo-600 px-4 py-2 text-sm font-medium text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-60 dark:border-indigo-400 dark:text-indigo-400 dark:hover:bg-indigo-950"
                    >
                        {isStarting ? "Starting…" : "Run"}
                    </button>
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
