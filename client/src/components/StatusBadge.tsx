import type { WorkflowStatus } from "@/store/workflowStore";

interface StatusBadgeProps {
  status: WorkflowStatus;
  version: number;
}

export function StatusBadge({ status, version }: StatusBadgeProps) {
  return (
    <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400">
      {status.toLowerCase()} · v{version}
    </span>
  );
}
