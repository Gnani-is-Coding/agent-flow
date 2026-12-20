import type { ReactElement } from "react";

interface SkeletonProps {
  className?: string;
}

interface SkeletonRowsProps {
  rows?: number;
}

export function Skeleton({ className = "" }: SkeletonProps): ReactElement {
  return <div aria-hidden="true" className={`animate-pulse rounded-md bg-neutral-200 dark:bg-neutral-800 ${className}`} />;
}

export function SkeletonRows({ rows = 4 }: SkeletonRowsProps): ReactElement {
  return (
    <div role="status" className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center justify-between gap-4 px-5 py-4">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
