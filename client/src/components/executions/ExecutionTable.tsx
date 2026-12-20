import { type ApiSuccess, type ExecutionListItem, type ExecutionRecord, type ExecutionStatus } from "@agentflow/shared";
import Link from "next/link";
import { useRouter } from "next/router";
import { ExecutionStatusBadge } from "@/components/executions/Timeline";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/lib/routes";

const MS_PER_SECOND = 1000;
const HEADINGS = ["Workflow", "Status", "Started"];
const CELL = "px-4 py-3 sm:px-5";
const RETRYABLE_STATUSES: readonly ExecutionStatus[] = ["FAILED", "CANCELLED"];

const timeFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function duration(startedAt: string | null, finishedAt: string | null): string {
  if (!startedAt || !finishedAt) return "–";
  const seconds = Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / MS_PER_SECOND);
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  return `${Math.floor(seconds / 86_400)}d ${Math.floor((seconds % 86_400) / 3600)}h`;
}

export function isRetryable(status: ExecutionStatus): boolean {
  return RETRYABLE_STATUSES.includes(status);
}

interface RetryButtonProps {
  executionId: string;
}

export function RetryButton({ executionId }: RetryButtonProps) {
  const router = useRouter();
  const { request, isLoading, error } = useApi<ApiSuccess<{ execution: ExecutionRecord }>>(
    `/executions/${executionId}/retry`,
    "post",
  );

  async function handleRetry(): Promise<void> {
    const res = await request();
    if (res) await router.push(`${ROUTES.executions}/${res.data.execution.id}`);
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={isLoading}
        onClick={handleRetry}
        className="rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
      >
        {isLoading ? "Retrying…" : "Retry"}
      </button>
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export function ExecutionTable({ executions }: { executions: ExecutionListItem[] }) {
  if (executions.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-sm text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
        No runs yet. Run a workflow to see it here.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-neutral-200 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
          <tr>
            {HEADINGS.map((heading) => (
              <th key={heading} scope="col" className={`${CELL} font-medium`}>
                {heading}
              </th>
            ))}
            <th scope="col" className={`${CELL} hidden font-medium sm:table-cell`}>
              Duration
            </th>
            <th scope="col" className={CELL}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
          {executions.map(({ id, workflow, status, createdAt, startedAt, finishedAt }) => (
            <tr key={id}>
              <td className={CELL}>
                <Link href={`${ROUTES.executions}/${id}`} className="font-medium text-neutral-900 hover:underline dark:text-neutral-100">
                  {workflow.name}
                </Link>
              </td>
              <td className={CELL}>
                <ExecutionStatusBadge status={status} />
              </td>
              <td className={`${CELL} text-neutral-600 dark:text-neutral-400`}>
                <time dateTime={createdAt}>{timeFormat.format(new Date(createdAt))}</time>
              </td>
              <td className={`${CELL} hidden text-neutral-600 sm:table-cell dark:text-neutral-400`}>{duration(startedAt, finishedAt)}</td>
              <td className={CELL}>{isRetryable(status) && <RetryButton executionId={id} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
