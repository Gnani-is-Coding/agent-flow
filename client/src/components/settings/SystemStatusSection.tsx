import { useEffect, type ReactNode } from "react";
import type { ApiSuccess, SystemStatus } from "@agentflow/shared";
import { Button } from "@/components/Button";
import { FormError } from "@/components/FormError";
import { useApi } from "@/hooks/useApi";
import { SettingsSection, SkeletonLines } from "./SettingsSection";

interface StatusRowProps {
  label: string;
  ok: boolean;
  detail: string;
}

function StatusRow({ label, ok, detail }: StatusRowProps) {
  return (
    <li className="flex items-start gap-3">
      <span
        aria-hidden="true"
        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${ok ? "bg-emerald-500" : "bg-amber-500"}`}
      />
      <div className="flex flex-col">
        <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">{label}</span>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          <span className="sr-only">{ok ? "OK: " : "Warning: "}</span>
          {detail}
        </span>
      </div>
    </li>
  );
}

function StatusRows({ status }: { status: SystemStatus }) {
  const aiOk = status.ai.openrouter || status.ai.gemini;
  return (
    <ul className="flex flex-col gap-4">
      <StatusRow
        label="AI generation"
        ok={aiOk}
        detail={aiOk ? `Using ${status.ai.active}` : "Rule-based fallback, no AI key is set"}
      />
      <StatusRow
        label="Encryption key"
        ok={status.encryptionKey}
        detail={status.encryptionKey ? "Healthy" : "Broken: tokens can't be saved"}
      />
      <StatusRow
        label="Background queue"
        ok={status.queue === "redis"}
        detail={
          status.queue === "redis"
            ? "Redis: runs survive restarts"
            : "Memory: runs are lost on restart"
        }
      />
      <StatusRow
        label="Discord app"
        ok={status.discordApp}
        detail={status.discordApp ? "Configured" : "Not configured"}
      />
    </ul>
  );
}

export function SystemStatusSection() {
  const { data, error, request } = useApi<ApiSuccess<SystemStatus>>("/auth/system-status", "get");

  useEffect(() => {
    void request();
  }, [request]);

  let body: ReactNode;
  if (error) {
    body = (
      <div className="inline-flex flex-col gap-3">
        <FormError message={error} />
        <Button type="button" onClick={() => void request()}>
          Try again
        </Button>
      </div>
    );
  } else if (!data) {
    body = <SkeletonLines count={4} />;
  } else {
    body = <StatusRows status={data.data} />;
  }

  return <SettingsSection title="System status">{body}</SettingsSection>;
}
