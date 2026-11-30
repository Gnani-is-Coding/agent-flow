import type { WorkflowStatus } from "@/store/workflowStore";

export interface WorkflowDashboard {
  total: number;
  byStatus: Record<WorkflowStatus, number>;
  executions: { total: number; successRate: number };
}

interface MetricGridProps {
  dashboard: WorkflowDashboard;
}

const NO_VALUE = "—";

export function MetricGrid({ dashboard }: MetricGridProps) {
  const { total, byStatus, executions } = dashboard;
  const metrics = [
    { label: "Total workflows", value: total },
    { label: "Active", value: byStatus.ACTIVE },
    { label: "Runs", value: executions.total },
    { label: "Success rate", value: executions.total === 0 ? NO_VALUE : `${executions.successRate}%` },
  ];

  return (
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map(({ label, value }) => (
        <div key={label} className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <dt className="text-sm text-neutral-500 dark:text-neutral-400">{label}</dt>
          <dd className="mt-2 text-3xl font-semibold tabular-nums text-neutral-900 dark:text-neutral-100">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
