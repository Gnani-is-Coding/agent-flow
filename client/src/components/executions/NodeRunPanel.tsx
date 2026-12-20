import type { NodeRunInfo } from "@agentflow/shared";

interface NodeRunPanelProps {
  label: string;
  run: NodeRunInfo;
}

export function NodeRunPanel({ label, run }: NodeRunPanelProps) {
  return (
    <section aria-live="polite" className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 text-sm dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-medium text-neutral-900 dark:text-neutral-100">{label}</h3>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {run.state} · {run.attempts} {run.attempts === 1 ? "attempt" : "attempts"}
        </p>
      </div>
      {run.error && <p className="text-red-600 dark:text-red-400">{run.error}</p>}
      {run.state === "done" && (
        <pre className="max-h-64 overflow-auto rounded-lg bg-neutral-100 p-3 font-mono text-xs text-neutral-800 dark:bg-neutral-950 dark:text-neutral-200">
          {JSON.stringify(run.output, null, 2)}
        </pre>
      )}
    </section>
  );
}
