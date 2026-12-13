import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ExecutionRecord,
  SOCKET_EVENTS,
  type ApiSuccess,
  type ExecutionListItem,
  type ExecutionStatus,
  type ExecutionStatusPayload,
  type Paginated,
} from "@agentflow/shared";
import { useApi } from "@/hooks/useApi";
import { getSocket } from "@/lib/socket";

interface Executions {
  items: ExecutionListItem[] | null;
  totalPages: number;
  error: string | null;
  reload: () => void;
}

export function useExecutions(page: number): Executions {
  const { data, error, request: load } = useApi<ApiSuccess<Paginated<ExecutionListItem>>>(`/executions?page=${page}`, "get");
  const [liveStatus, setLiveStatus] = useState<Record<string, ExecutionStatus>>({});
  const fetched = data?.data.items;

  useEffect(() => {
    void load();
  }, [load]);

  // pushed statuses are dropped here: after a gap in the connection they can be older than the page being loaded
  const reload = useCallback((): void => {
    setLiveStatus({});
    void load();
  }, [load]);

  useEffect(() => {
    const onStatus = (payload: ExecutionStatusPayload): void => {
      // if payload.executionId is one of the runs in `fetched`, save its new status with setLiveStatus((current) => ...).
      //   Otherwise it's a run this page hasn't loaded yet (someone just started it): call reload().
      const isOnPage = fetched?.some((executionRecord: ExecutionRecord) => executionRecord.id === payload.executionId)
      if (isOnPage) {
        setLiveStatus((cur) => ({ ...cur, [payload.executionId]: payload.status }))
      } else {
        reload()
      }
    };

    const socket = getSocket();
    // a reconnect may have missed status changes, so the page is loaded again
    socket.on("connect", reload);
    socket.on(SOCKET_EVENTS.executionStatus, onStatus);

    return () => {
      socket.off("connect", reload);
      socket.off(SOCKET_EVENTS.executionStatus, onStatus);
    };
  }, [fetched, reload]);

  const items = useMemo(
    () => fetched?.map((item) => ({ ...item, status: liveStatus[item.id] ?? item.status })) ?? null,
    [fetched, liveStatus],
  );

  return { items, totalPages: data?.data.totalPages ?? 1, error, reload };
}
