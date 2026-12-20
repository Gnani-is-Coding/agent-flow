import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { ProfileSection } from "@/components/settings/ProfileSection";
import { SettingsSection } from "@/components/settings/SettingsSection";
import { SystemStatusSection } from "@/components/settings/SystemStatusSection";
import { ThemePicker } from "@/components/settings/ThemePicker";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/lib/routes";
import { readTheme, saveTheme, type Theme } from "@/lib/theme";
import { useAuth } from "@/store/authStore";

const LINK_CLASS = "text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400";

const LOGOUT_CLASS =
  "rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:opacity-60 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800";

function AppearanceSection() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  const choose = (next: Theme): void => {
    saveTheme(next);
    setTheme(next);
  };

  return (
    <SettingsSection title="Appearance">
      <ThemePicker value={theme} onChange={choose} />
    </SettingsSection>
  );
}

function SessionSection() {
  const router = useRouter();
  const clear = useAuth((s) => s.clear);
  const { isLoading: loggingOut, request: logoutRequest } = useApi("/auth/logout", "post");

  async function handleLogout(): Promise<void> {
    // logout returns 204, so data is "" — only null means failure
    const result = await logoutRequest();
    if (result === null) return;
    clear();
    await router.replace(ROUTES.login);
  }

  return (
    <SettingsSection title="Session">
      <button type="button" onClick={handleLogout} disabled={loggingOut} className={LOGOUT_CLASS}>
        Log out
      </button>
    </SettingsSection>
  );
}

function SettingsContent() {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <ProfileSection />
      <SystemStatusSection />
      <SettingsSection title="Integrations">
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-neutral-600 dark:text-neutral-400">
          Connect Discord and other services that workflows post to.
          <Link href={ROUTES.integrations} className={LINK_CLASS}>
            Manage integrations
          </Link>
        </p>
      </SettingsSection>
      <AppearanceSection />
      <SessionSection />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AuthGuard>
      <AppShell title="Settings">
        <SettingsContent />
      </AppShell>
    </AuthGuard>
  );
}
