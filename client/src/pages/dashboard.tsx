import type { ApiSuccess, Paginated, WorkflowDashboard, WorkflowMeta } from "@agentflow/shared";
import Link from "next/link";
import { useCallback, useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { Button } from "@/components/Button";
import { FormError } from "@/components/FormError";
import { MetricGrid } from "@/components/dashboard/MetricGrid";
import { WorkflowList } from "@/components/dashboard/WorkflowList";
import { Skeleton, SkeletonRows } from "@/components/Skeleton";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/lib/routes";

const RECENT_LIMIT = 5;
const METRIC_COUNT = 4;

function DashboardContent() {
  const { data: metrics, error: metricsError, request: loadMetrics } = useApi<ApiSuccess<WorkflowDashboard>>("/workflows/dashboard", "get");
  const { data: recent, error: recentError, request: loadRecent } = useApi<ApiSuccess<Paginated<WorkflowMeta>>>(
    `/workflows?limit=${RECENT_LIMIT}`,
    "get",
  );

  const load = useCallback((): void => {
    void loadMetrics();
    void loadRecent();
  }, [loadMetrics, loadRecent]);

  useEffect(load, [load]);

  const error = metricsError ?? recentError;
  if (error) {
    return (
      <div className="inline-flex flex-col gap-3">
        <FormError message={error} />
        <Button type="button" onClick={load}>
          Try again
        </Button>
      </div>
    );
  }

  if (!metrics || !recent) {
    return (
      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
          {Array.from({ length: METRIC_COUNT }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
        <SkeletonRows rows={RECENT_LIMIT} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <MetricGrid dashboard={metrics.data} />
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">Recent workflows</h2>
          <div className="flex items-center gap-3">
            <Link
              href={ROUTES.builder}
              className="rounded-lg border border-indigo-600 px-4 py-2 text-sm font-medium text-indigo-600 transition hover:bg-indigo-50 dark:border-indigo-400 dark:text-indigo-400 dark:hover:bg-indigo-950"
            >
              Generate with AI
            </Link>
            <Link
              href={ROUTES.newWorkflow}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
            >
              New workflow
            </Link>
          </div>
        </div>
        <WorkflowList workflows={recent.data.items} />
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <AppShell title="Dashboard">
        <DashboardContent />
      </AppShell>
    </AuthGuard>
  );
}
