import Link from "next/link";
import { useCallback, useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { Button } from "@/components/Button";
import { FormError } from "@/components/FormError";
import { MetricGrid, type WorkflowDashboard } from "@/components/dashboard/MetricGrid";
import { WorkflowList } from "@/components/dashboard/WorkflowList";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/lib/routes";
import type { WorkflowMeta } from "@/store/workflowStore";

const RECENT_LIMIT = 5;

interface DashboardResponse {
  data: WorkflowDashboard;
}

interface RecentResponse {
  data: { items: WorkflowMeta[] };
}

function DashboardContent() {
  const { data: metrics, error: metricsError, request: loadMetrics } = useApi<DashboardResponse>("/workflows/dashboard", "get");
  const { data: recent, error: recentError, request: loadRecent } = useApi<RecentResponse>(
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
      <p role="status" className="text-sm text-neutral-500 dark:text-neutral-400">
        Loading…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <MetricGrid dashboard={metrics.data} />
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">Recent workflows</h2>
          <Link
            href={ROUTES.newWorkflow}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
          >
            New workflow
          </Link>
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
