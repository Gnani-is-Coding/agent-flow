import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { Button } from "@/components/Button";
import { ExecutionTable } from "@/components/executions/ExecutionTable";
import { FormError } from "@/components/FormError";
import { useExecutions } from "@/hooks/useExecutions";

const PAGE_BUTTON =
  "rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800";

function ExecutionsContent() {
  const [page, setPage] = useState(1);
  const { items, totalPages, error, reload } = useExecutions(page);

  if (error) {
    return (
      <div className="inline-flex flex-col gap-3">
        <FormError message={error} />
        <Button type="button" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }

  if (!items) {
    return (
      <p role="status" className="text-sm text-neutral-500 dark:text-neutral-400">
        Loading…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ExecutionTable executions={items} />
      {totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-3">
          <button type="button" className={PAGE_BUTTON} disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Prev
          </button>
          <span className="text-sm text-neutral-600 dark:text-neutral-400">
            {page} / {totalPages}
          </span>
          <button type="button" className={PAGE_BUTTON} disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </div>
  );
}

export default function ExecutionsPage() {
  return (
    <AuthGuard>
      <AppShell title="Executions">
        <ExecutionsContent />
      </AppShell>
    </AuthGuard>
  );
}
