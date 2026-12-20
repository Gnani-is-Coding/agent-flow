import type { IntegrationSummary } from "@agentflow/shared";
import { Button } from "@/components/Button";
import type { IntegrationAction } from "@/hooks/useIntegrations";

interface IntegrationCardProps {
  integration: IntegrationSummary;
  busy: IntegrationAction | null;
  onConnect: () => void;
  onTest: () => void;
  onToggle: () => void;
  onDisconnect: () => void;
}

const SECONDARY =
  "rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800";
const DANGER =
  "rounded-lg border border-red-300 px-3 py-2 text-sm text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950";

function statusOf({ connected, enabled }: IntegrationSummary): { label: string; dot: string } {
  if (!connected) return { label: "Not connected", dot: "bg-neutral-400" };
  if (!enabled) return { label: "Turned off", dot: "bg-amber-500" };
  return { label: "Connected", dot: "bg-emerald-500" };
}

export function IntegrationCard({ integration, busy, onConnect, onTest, onToggle, onDisconnect }: IntegrationCardProps) {
  const { name, connected, enabled, details, connectedAt } = integration;
  const status = statusOf(integration);
  const isBusy = busy !== null;

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-neutral-200 p-5 dark:border-neutral-800">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">{name}</h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">Post workflow messages to a channel you pick.</p>
        </div>
        <span className="inline-flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
          <span aria-hidden className={`h-2 w-2 rounded-full ${status.dot}`} />
          {status.label}
        </span>
      </header>

      {connected && details && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-neutral-500 dark:text-neutral-400">Webhook</dt>
          <dd>{details.webhookName}</dd>
          <dt className="text-neutral-500 dark:text-neutral-400">Channel ID</dt>
          <dd className="font-mono text-xs leading-5">{details.channelId}</dd>
          {connectedAt && (
            <>
              <dt className="text-neutral-500 dark:text-neutral-400">Connected</dt>
              <dd>{new Date(connectedAt).toLocaleString()}</dd>
            </>
          )}
        </dl>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" className="w-auto" loading={busy === "connect"} disabled={isBusy} onClick={onConnect}>
          {connected ? "Reconnect" : `Connect ${name}`}
        </Button>
        {connected && (
          <>
            <button type="button" className={SECONDARY} disabled={isBusy || !enabled} onClick={onTest}>
              {busy === "test" ? "Sending…" : "Send test"}
            </button>
            <button type="button" className={SECONDARY} disabled={isBusy} onClick={onToggle}>
              {enabled ? "Turn off" : "Turn on"}
            </button>
            <button type="button" className={DANGER} disabled={isBusy} onClick={onDisconnect}>
              {busy === "disconnect" ? "Disconnecting…" : "Disconnect"}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
