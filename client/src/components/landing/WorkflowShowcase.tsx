const STEPS = [
  { tag: "Trigger", label: "Every day at 09:00" },
  { tag: "AI", label: "Write a short morning update" },
  { tag: "Discord", label: "Post to #general" },
] as const;

export function WorkflowShowcase() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-16">
      <h2 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">From one sentence to a workflow</h2>
      <div className="mt-8 grid gap-8 md:grid-cols-2 md:items-start">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">You write</p>
          <p className="mt-3 rounded-lg bg-neutral-100 px-4 py-3 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100">
            &ldquo;Post to Discord every morning at 9&rdquo;
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-2 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">AgentFlow builds</p>
          {STEPS.map(({ tag, label }, index) => (
            <div key={tag} className="flex flex-col items-stretch gap-2">
              {index > 0 && <div aria-hidden="true" className="mx-auto h-4 w-px bg-indigo-300 dark:bg-indigo-700" />}
              <div className="flex items-center gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 dark:border-indigo-800 dark:bg-indigo-950">
                <span className="rounded bg-indigo-600 px-2 py-0.5 text-xs font-medium text-white">{tag}</span>
                <span className="text-sm text-neutral-800 dark:text-neutral-200">{label}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
