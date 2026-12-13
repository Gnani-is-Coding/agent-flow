import { useRouter } from "next/router";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { ExecutionStatusBadge, Timeline } from "@/components/executions/Timeline";
import { FormError } from "@/components/FormError";
import { useExecutionTimeline } from "@/hooks/useExecutionTimeline";

function ExecutionContent({ executionId }: { executionId: string }) {
  const { logs, status, error } = useExecutionTimeline(executionId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <h2 className="font-mono text-sm text-neutral-600 dark:text-neutral-400">{executionId}</h2>
        {status && <ExecutionStatusBadge status={status} />}
      </div>
      {error ? <FormError message={error} /> : <Timeline logs={logs} />}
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
