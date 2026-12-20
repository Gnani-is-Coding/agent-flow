import { DEFAULT_PAGE_SIZE, type ApiSuccess, type Paginated, type WorkflowMeta } from "@agentflow/shared";
import Link from "next/link";
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { Button } from "@/components/Button";
import { FormError } from "@/components/FormError";
import { WorkflowList } from "@/components/dashboard/WorkflowList";
import { SkeletonRows } from "@/components/Skeleton";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/lib/routes";

const SEARCH_DEBOUNCE_MS = 300;
const MAX_SEARCH_LENGTH = 100;

const PAGE_BUTTON =
  "rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800";
const OUTLINE_LINK =
  "rounded-lg border border-indigo-600 px-4 py-2 text-sm font-medium text-indigo-600 transition hover:bg-indigo-50 dark:border-indigo-400 dark:text-indigo-400 dark:hover:bg-indigo-950";
const SOLID_LINK = "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500";

function workflowsPath(page: number, search: string): string {
  const params = new URLSearchParams({ page: String(page), limit: String(DEFAULT_PAGE_SIZE) });
  if (search) params.set("search", search);
  return `/workflows?${params.toString()}`;
}

function WorkflowsContent(): ReactElement {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, request: load } = useApi<ApiSuccess<Paginated<WorkflowMeta>>>(workflowsPath(page, search), "get");

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(input.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const items = data?.data.items;
  const totalPages = data?.data.totalPages ?? 1;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          aria-label="Search workflows"
          placeholder="Search workflows"
          value={input}
          maxLength={MAX_SEARCH_LENGTH}
          onChange={(e) => setInput(e.target.value)}
          className="min-w-0 flex-1 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-indigo-500 sm:max-w-xs dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
        />
        <div className="flex items-center gap-3">
          <Link href={ROUTES.builder} className={OUTLINE_LINK}>
            Generate with AI
          </Link>
          <Link href={ROUTES.newWorkflow} className={SOLID_LINK}>
            New workflow
          </Link>
        </div>
      </div>

      {error && (
        <div className="inline-flex flex-col gap-3">
          <FormError message={error} />
          <Button type="button" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      )}
      {!error && !items && <SkeletonRows rows={DEFAULT_PAGE_SIZE} />}
      {!error && items && (
        <>
          <WorkflowList workflows={items} emptyText={search ? `No workflows match "${search}".` : undefined} />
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
        </>
      )}
    </div>
  );
}

export default function WorkflowsPage(): ReactElement {
  return (
    <AuthGuard>
      <AppShell title="Workflows">
        <WorkflowsContent />
      </AppShell>
    </AuthGuard>
  );
}
