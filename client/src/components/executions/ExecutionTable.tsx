import type { ExecutionListItem } from "@agentflow/shared";
import Link from "next/link";
import { ExecutionStatusBadge } from "@/components/executions/Timeline";
import { ROUTES } from "@/lib/routes";

const MS_PER_SECOND = 1000;
const HEADINGS = ["Workflow", "Status", "Started", "Duration"];
const CELL = "px-5 py-3";

const timeFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function duration(startedAt: string | null, finishedAt: string | null): string {
  if (!startedAt || !finishedAt) return "–";
  return `${Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / MS_PER_SECOND)}s`;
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
              <td className={`${CELL} text-neutral-600 dark:text-neutral-400`}>{duration(startedAt, finishedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
