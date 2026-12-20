import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import { ROUTES } from "@/lib/routes";
import { useAuth } from "@/store/authStore";
import { useApi } from "@/hooks/useApi";
import { NotificationBell } from "./NotificationBell";


interface AppShellProps {
  title: string;
  children: ReactNode;
}

interface NavLinksProps {
  pathname: string;
}

const NAV_ITEMS = [
  { label: "Dashboard", href: ROUTES.dashboard },
  { label: "Workflows", href: ROUTES.workflows },
  { label: "Executions", href: ROUTES.executions },
  { label: "Integrations", href: ROUTES.integrations },
  { label: "Settings", href: ROUTES.settings },
] as const;

function NavLinks({ pathname }: NavLinksProps): ReactElement {
  return (
    <>
      {NAV_ITEMS.map(({ label, href }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${active
              ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
              : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              }`}
          >
            {label}
          </Link>
        );
      })}
    </>
  );
}

export function AppShell({ title, children }: AppShellProps) {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const clear = useAuth((s) => s.clear);
  const { isLoading: loggingOut, request: logoutRequest } = useApi("/auth/logout", "post");
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const closeMenu = (): void => setMenuOpen(false);
    router.events.on("routeChangeStart", closeMenu);
    return () => router.events.off("routeChangeStart", closeMenu);
  }, [router.events]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  async function handleLogout(): Promise<void> {
    // logout returns 204, so data is "" — only null means failure
    const result = await logoutRequest();
    if (result === null) return;
    clear();
    await router.replace(ROUTES.login);
  }

  return (
    <div className="flex min-h-screen bg-neutral-50 dark:bg-neutral-950">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-neutral-200 bg-white md:flex dark:border-neutral-800 dark:bg-neutral-900">
        <div className="px-6 py-5 text-lg font-semibold tracking-tight text-indigo-600 dark:text-indigo-400">AgentFlow</div>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          <NavLinks pathname={router.pathname} />
        </nav>
      </aside>

      <div id="mobile-nav" className={menuOpen ? "fixed inset-0 z-40 md:hidden" : "hidden"}>
        <div aria-hidden="true" className="absolute inset-0 bg-neutral-900/40" onClick={() => setMenuOpen(false)} />
        <nav aria-label="Mobile" className="relative flex h-full w-60 flex-col gap-1 border-r border-neutral-200 bg-white px-3 py-5 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center justify-between px-3 pb-4">
            <span className="text-lg font-semibold tracking-tight text-indigo-600 dark:text-indigo-400">AgentFlow</span>
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="rounded-lg p-1 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <NavLinks pathname={router.pathname} />
        </nav>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-4 sm:px-6 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Open menu"
              aria-controls="mobile-nav"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="shrink-0 rounded-lg p-2 text-neutral-600 hover:bg-neutral-100 md:hidden dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="truncate text-lg font-semibold text-neutral-900 dark:text-neutral-100">{title}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <NotificationBell />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{user?.name}</p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">{user?.role.toLowerCase()}</p>
            </div>
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-60 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Log out
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
