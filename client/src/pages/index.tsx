import Link from "next/link";
import Router from "next/router";
import { useEffect } from "react";
import { AgentsSection } from "@/components/landing/AgentsSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { WorkflowShowcase } from "@/components/landing/WorkflowShowcase";
import { Spinner } from "@/components/Spinner";
import { ROUTES } from "@/lib/routes";
import { useAuth } from "@/store/authStore";

const PRIMARY_LINK =
  "rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500";

const SECONDARY_LINK =
  "rounded-lg border border-neutral-300 px-5 py-2.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800";

export default function Home() {
  const user = useAuth((s) => s.user);
  const hydrated = useAuth((s) => s.hydrated);

  useEffect(() => {
    if (hydrated && user) void Router.replace(ROUTES.dashboard);
  }, [hydrated, user]);

  if (!hydrated || user) return <Spinner />;

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <span className="text-lg font-semibold tracking-tight text-indigo-600 dark:text-indigo-400">AgentFlow</span>
        <Link href={ROUTES.login} className="text-sm font-medium text-neutral-700 hover:underline dark:text-neutral-300">
          Log in
        </Link>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-6 pb-12 pt-16 text-center">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Describe the workflow. AgentFlow builds and runs it.</h1>
          <p className="mx-auto mt-5 max-w-xl text-neutral-600 dark:text-neutral-400">
            AI workflow automation for your everyday tools. Write a goal, review the steps, and watch every run happen live.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href={ROUTES.register} className={PRIMARY_LINK}>
              Get started
            </Link>
            <Link href={ROUTES.login} className={SECONDARY_LINK}>
              Log in
            </Link>
          </div>
        </section>

        <WorkflowShowcase />
        <AgentsSection />
        <FeaturesSection />

        <section className="mx-auto max-w-3xl px-6 py-16 text-center">
          <h2 className="text-2xl font-semibold tracking-tight">Start your first workflow</h2>
          <div className="mt-6">
            <Link href={ROUTES.register} className={PRIMARY_LINK}>
              Get started
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-neutral-200 px-6 py-6 text-center text-sm text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
        AgentFlow
      </footer>
    </div>
  );
}
