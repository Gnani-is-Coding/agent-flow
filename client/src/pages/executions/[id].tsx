import { useMemo, useState } from "react";
import { useRouter } from "next/router";
import { nodeStates, planOrder, type ApiSuccess, type ExecutionRecord } from "@agentflow/shared";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { NodeRunPanel } from "@/components/executions/NodeRunPanel";
import { RunCanvas } from "@/components/executions/RunCanvas";
import { ExecutionStatusBadge, Timeline } from "@/components/executions/Timeline";
import { FormError } from "@/components/FormError";
import { useExecutionTimeline } from "@/hooks/useExecutionTimeline";
import api from "@/lib/api";

const RETRYABLE_STATUSES = ["FAILED", "CANCELLED"];

function ExecutionContent({ executionId }: { executionId: string }) {
  const router = useRouter();
  const { logs, status, snapshot, runError, error } = useExecutionTimeline(executionId);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const states = useMemo(
    () => (snapshot && status ? nodeStates(planOrder(logs, snapshot.nodes.map((node) => node.id)), logs, status) : null),
    [logs, snapshot, status],
  );
  const selectedNode = snapshot?.nodes.find((node) => node.id === selectedNodeId);
  const selectedRun = selectedNodeId && states ? states[selectedNodeId] : undefined;

  async function retry(): Promise<void> {
    setRetrying(true);
    setRetryError(null);
    try {
      const res = await api.post<ApiSuccess<{ execution: ExecutionRecord }>>(`/executions/${executionId}/retry`);
      await router.push(`/executions/${res.data.data.execution.id}`);
    } catch {
      setRetryError("Couldn't retry this execution");
      setRetrying(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-mono text-sm text-neutral-600 dark:text-neutral-400">{executionId}</h2>
        {status && <ExecutionStatusBadge status={status} />}
        {status && RETRYABLE_STATUSES.includes(status) && (
          <button
            type="button"
            onClick={() => void retry()}
            disabled={retrying}
            className="ml-auto rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {retrying ? "Retrying..." : "Retry"}
          </button>
        )}
      </div>
      {retryError && <FormError message={retryError} />}
      {runError && status === "FAILED" && <FormError message={runError} />}
      {error ? (
        <FormError message={error} />
      ) : (
        <>
          {snapshot && states && (
            <RunCanvas snapshot={snapshot} states={states} selectedNodeId={selectedNodeId} onSelect={setSelectedNodeId} />
          )}
          {selectedNode && selectedRun && <NodeRunPanel label={selectedNode.data.label} run={selectedRun} />}
          <details open className="flex flex-col gap-2">
            <summary className="cursor-pointer text-sm font-medium text-neutral-700 dark:text-neutral-300">Event log</summary>
            <Timeline logs={logs} />
          </details>
        </>
      )}
    </div>
  );
}

export default function ExecutionPage() {
  const router = useRouter();
  const executionId = typeof router.query.id === "string" ? router.query.id : undefined;

  return (
    <AuthGuard>
      <AppShell title="Execution">{executionId && <ExecutionContent key={executionId} executionId={executionId} />}</AppShell>
    </AuthGuard>
  );
}
