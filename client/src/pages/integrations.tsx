import { useEffect } from "react";
import { useRouter } from "next/router";
import { AppShell } from "@/components/AppShell";
import { AuthGuard } from "@/components/AuthGuard";
import { Button } from "@/components/Button";
import { FormError } from "@/components/FormError";
import { SkeletonRows } from "@/components/Skeleton";
import { IntegrationCard } from "@/components/integrations/IntegrationCard";
import { useIntegrations } from "@/hooks/useIntegrations";
import { ROUTES } from "@/lib/routes";

const INTEGRATION_ROWS = 3;

const SUCCESS_BOX =
  "rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";

const textOf = (value: string | string[] | undefined): string | null => (typeof value === "string" ? value : null);

// the server's OAuth callback lands here with ?connected=<provider> or ?error=<message>
function useCallbackResult(): { connected: string | null; error: string | null } {
  const router = useRouter();
  const connected = textOf(router.query.connected);
  const error = textOf(router.query.error);
  const hasResult = Boolean(connected || error);

  useEffect(() => {
    // keep the result in router state but clean the address bar, so a refresh doesn't show it again
    if (router.isReady && hasResult && router.asPath !== ROUTES.integrations) {
      void router.replace({ pathname: router.pathname, query: router.query }, ROUTES.integrations, { shallow: true });
    }
  }, [router, hasResult]);

  return { connected, error };
}

function IntegrationsContent() {
  const { items, loadError, reload, busy, notice, connect, sendTest, setEnabled, disconnect } = useIntegrations();
  const callback = useCallbackResult();

  if (loadError) {
    return (
      <div className="inline-flex flex-col gap-3">
        <FormError message={loadError} />
        <Button type="button" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }

  if (!items) {
    return (
      <div className="max-w-2xl">
        <SkeletonRows rows={INTEGRATION_ROWS} />
      </div>
    );
  }

  const confirmDisconnect = (provider: string, name: string): void => {
    if (window.confirm(`Disconnect ${name}? Workflows that post to ${name} will fail until you connect again.`)) void disconnect(provider);
  };

  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div aria-live="polite" className="flex flex-col gap-2">
        {callback.connected && !notice && <p className={SUCCESS_BOX}>Connected. Send a test message to check it works.</p>}
        {callback.error && !notice && <FormError message={callback.error} />}
        {notice?.tone === "success" && <p className={SUCCESS_BOX}>{notice.text}</p>}
        {notice?.tone === "error" && <FormError message={notice.text} />}
      </div>

      {items.map((integration) => (
        <IntegrationCard
          key={integration.provider}
          integration={integration}
          busy={busy}
          onConnect={() => void connect(integration.provider)}
          onTest={() => void sendTest(integration.provider)}
          onToggle={() => void setEnabled(integration.provider, !integration.enabled)}
          onDisconnect={() => confirmDisconnect(integration.provider, integration.name)}
        />
      ))}
    </div>
  );
}

export default function IntegrationsPage() {
  return (
    <AuthGuard>
      <AppShell title="Integrations">
        <IntegrationsContent />
      </AppShell>
    </AuthGuard>
  );
}
