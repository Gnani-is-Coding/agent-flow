import type { ExecutionEventPayload, ExecutionStatus } from "@agentflow/shared";

const AGENT_STYLES: Record<string, string> = {
  PLANNER: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
  EXECUTION: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  VALIDATION: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  RECOVERY: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  MONITORING: "bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300",
};
const DEFAULT_AGENT_STYLE = "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";

const STATUS_STYLES: Record<ExecutionStatus, string> = {
  PENDING: "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
  RUNNING: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
  RETRYING: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  PAUSED: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  COMPLETED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  FAILED: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  CANCELLED: "bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-400",
};

const timeFormat = new Intl.DateTimeFormat("en", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });

export function ExecutionStatusBadge({ status }: { status: ExecutionStatus }) {
  return (
    <span role="status" className={`rounded-md px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}>
      {status.toLowerCase()}
    </span>
  );
}

export function Timeline({ logs }: { logs: ExecutionEventPayload[] }) {
  if (logs.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-sm text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
        No events yet.
      </p>
    );
  }

  return (
    <ol
      aria-live="polite"
      className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900"
    >
      {logs.map(({ id, agent, message, createdAt }) => (
        <li key={id} className="flex items-center gap-4 px-5 py-3 text-sm">
          <time dateTime={createdAt} className="shrink-0 font-mono text-xs text-neutral-500 dark:text-neutral-400">
            {timeFormat.format(new Date(createdAt))}
          </time>
          <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${AGENT_STYLES[agent] ?? DEFAULT_AGENT_STYLE}`}>
            {agent.toLowerCase()}
          </span>
          <span className="min-w-0 text-neutral-800 dark:text-neutral-200">{message}</span>
        </li>
      ))}
    </ol>
  );
}
