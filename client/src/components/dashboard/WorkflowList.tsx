import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { ROUTES } from "@/lib/routes";
import type { WorkflowMeta } from "@agentflow/shared";

interface WorkflowListProps {
  workflows: WorkflowMeta[];
  emptyText?: string;
}

const NO_WORKFLOWS_TEXT = "No workflows yet. Create your first one to see it here.";

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];
const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function timeAgo(iso: string): string {
  const diff = new Date(iso).getTime() - Date.now();
  const match = UNITS.find(([, ms]) => Math.abs(diff) >= ms);
  if (!match) return "just now";
  const [unit, size] = match;
  return relativeTime.format(Math.round(diff / size), unit);
}

export function WorkflowList({ workflows, emptyText = NO_WORKFLOWS_TEXT }: WorkflowListProps) {
  if (workflows.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-neutral-300 bg-white p-10 text-center text-sm text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
        {emptyText}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900">
      {workflows.map(({ id, name, status, version, updatedAt }) => (
        <li key={id}>
          <Link
            href={`${ROUTES.workflows}/${id}`}
            className="flex items-center justify-between gap-4 px-5 py-4 transition first:rounded-t-2xl last:rounded-b-2xl hover:bg-neutral-50 dark:hover:bg-neutral-800/50"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="truncate text-sm font-medium text-neutral-900 dark:text-neutral-100">{name}</span>
              <StatusBadge status={status} version={version} />
            </span>
            <time dateTime={updatedAt} className="shrink-0 text-xs text-neutral-500 dark:text-neutral-400">
              {timeAgo(updatedAt)}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  );
}
