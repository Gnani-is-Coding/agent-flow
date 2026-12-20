const AGENTS = [
  { name: "Planner", role: "Breaks your goal into ordered steps." },
  { name: "Execution", role: "Runs each step with the right node." },
  { name: "Validation", role: "Checks every step's output before moving on." },
  { name: "Recovery", role: "Retries or reroutes when a step fails." },
  { name: "Monitoring", role: "Tracks progress and reports status live." },
] as const;

export function AgentsSection() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-16">
      <h2 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">Five agents, one workflow</h2>
      <p className="mt-2 max-w-2xl text-neutral-600 dark:text-neutral-400">
        Each run is handled by a small team of agents. Each one has a single job, so you always know where a run stands.
      </p>
      <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {AGENTS.map(({ name, role }, index) => (
          <li key={name} className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900">
            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">0{index + 1}</span>
            <h3 className="mt-1 font-semibold text-neutral-900 dark:text-neutral-100">{name}</h3>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{role}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
