import type { ReactNode } from "react";

interface MessageScreenProps {
  eyebrow?: string;
  title: string;
  message: string;
  children?: ReactNode;
}

export function MessageScreen({ eyebrow, title, message, children }: MessageScreenProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 dark:bg-neutral-950">
      <div className="w-full max-w-sm">
        <p className="mb-8 text-center text-lg font-semibold tracking-tight text-indigo-600 dark:text-indigo-400">AgentFlow</p>
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
          {eyebrow && <p className="text-sm font-semibold text-indigo-600 dark:text-indigo-400">{eyebrow}</p>}
          <h1 className="mt-1 text-xl font-semibold text-neutral-900 dark:text-neutral-100">{title}</h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">{message}</p>
          {children && <div className="mt-6">{children}</div>}
        </div>
      </div>
    </main>
  );
}
