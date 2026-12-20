import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import type { ApiSuccess, IntegrationSummary } from "@agentflow/shared";
import { useApi } from "@/hooks/useApi";
import api from "@/lib/api";

export type IntegrationAction = "connect" | "test" | "toggle" | "disconnect";

interface Integrations {
  items: IntegrationSummary[] | null;
  loadError: string | null;
  reload: () => void;
  busy: IntegrationAction | null;
  notice: { tone: "success" | "error"; text: string } | null;
  connect: (provider: string) => Promise<void>;
  sendTest: (provider: string) => Promise<void>;
  setEnabled: (provider: string, enabled: boolean) => Promise<void>;
  disconnect: (provider: string) => Promise<void>;
}

const messageOf = (e: unknown): string =>
  (isAxiosError(e) ? e.response?.data?.message : undefined) ?? "Something went wrong, try again";

export function useIntegrations(): Integrations {
  const { data, error: loadError, request: load } = useApi<ApiSuccess<IntegrationSummary[]>>("/integrations", "get");
  const [busy, setBusy] = useState<IntegrationAction | null>(null);
  const [notice, setNotice] = useState<Integrations["notice"]>(null);

  useEffect(() => {
    void load();
  }, [load]);

  // Back from Discord can restore this page from the browser's cache with the button still spinning
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent): void => {
      if (event.persisted) setBusy(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const reload = useCallback((): void => {
    void load();
  }, [load]);

  const run = useCallback(
    async (action: IntegrationAction, work: () => Promise<string | null>): Promise<void> => {
      setBusy(action);
      setNotice(null);
      try {
        const success = await work();
        if (success) setNotice({ tone: "success", text: success });
        await load();
      } catch (e: unknown) {
        setNotice({ tone: "error", text: messageOf(e) });
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  // stays busy on success: assign() only starts leaving the page, so resetting would flash the button back
  const connect = async (provider: string): Promise<void> => {
    setBusy("connect");
    setNotice(null);
    try {
      const res = await api.post<ApiSuccess<{ url: string }>>(`/integrations/${provider}/start`);
      window.location.assign(res.data.data.url);
    } catch (e: unknown) {
      setNotice({ tone: "error", text: messageOf(e) });
      setBusy(null);
    }
  };

  const sendTest = (provider: string): Promise<void> =>
    run("test", async () => {
      await api.post(`/integrations/${provider}/test`);
      return "Test message sent, check your Discord channel";
    });

  const setEnabled = (provider: string, enabled: boolean): Promise<void> =>
    run("toggle", async () => {
      await api.patch(`/integrations/${provider}`, { enabled });
      return enabled ? "Turned on" : "Turned off: workflows can't send messages until you turn it back on";
    });

  const disconnect = (provider: string): Promise<void> =>
    run("disconnect", async () => {
      await api.delete(`/integrations/${provider}`);
      return "Disconnected, and the webhook was removed from your channel";
    });

  return { items: data?.data ?? null, loadError, reload, busy, notice, connect, sendTest, setEnabled, disconnect };
}
