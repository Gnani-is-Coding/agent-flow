const FEATURES = [
  {
    title: "Build from a sentence",
    body: "Describe what you want in plain English. AgentFlow drafts the workflow, and you edit it on a canvas.",
  },
  {
    title: "Connect the apps you use",
    body: "Link Discord once and any workflow can post to it. Your credentials are stored encrypted.",
  },
  {
    title: "See every run",
    body: "Watch each step light up as it runs, and see exactly what failed and why when something goes wrong.",
  },
] as const;

export function FeaturesSection() {
  return (
    <section className="mx-auto max-w-5xl px-6 py-16">
      <h2 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">Automation that runs on its own</h2>
      <div className="mt-8 grid gap-6 md:grid-cols-3">
        {FEATURES.map(({ title, body }) => (
          <article key={title} className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
            <h3 className="font-semibold text-neutral-900 dark:text-neutral-100">{title}</h3>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
