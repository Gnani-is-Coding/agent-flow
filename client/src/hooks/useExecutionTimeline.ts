import { useEffect, useState } from "react";
import {
  SOCKET_EVENTS,
  type ApiSuccess,
  type ExecutionDetail,
  type ExecutionEventPayload,
  type ExecutionStatus,
  type ExecutionStatusPayload,
  type WatchReply,
  type WorkflowSnapshot,
} from "@agentflow/shared";
import api from "@/lib/api";
import { getSocket } from "@/lib/socket";

function errorMessageOf(error: unknown): string | null {
  return typeof error === "object" && error !== null && "message" in error && typeof error.message === "string" ? error.message : null;
}

interface ExecutionTimeline {
  logs: ExecutionEventPayload[];
  status: ExecutionStatus | null;
  snapshot: WorkflowSnapshot | null;
  runError: string | null;
  error: string | null;
}

// live events and fetched history overlap, so rows are keyed by id
function mergeLogs(current: ExecutionEventPayload[], incoming: ExecutionEventPayload[]): ExecutionEventPayload[] {
  const byId = new Map([...current, ...incoming].map((log) => [log.id, log]));
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

export function useExecutionTimeline(executionId: string): ExecutionTimeline {
  const [logs, setLogs] = useState<ExecutionEventPayload[]>([]);
  const [status, setStatus] = useState<ExecutionStatus | null>(null);
  const [snapshot, setSnapshot] = useState<WorkflowSnapshot | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const addLogs = (incoming: ExecutionEventPayload[]): void => {
      if (!cancelled) setLogs((current) => mergeLogs(current, incoming));
    };

    // ponytail: a live status that lands while this fetch is in flight can be overwritten by the older fetched one; compare timestamps if it shows
    async function loadHistory(): Promise<void> {
      try {
        const [execution, timeline] = await Promise.all([
          api.get<ApiSuccess<{ execution: ExecutionDetail }>>(`/executions/${executionId}`),
          api.get<ApiSuccess<{ logs: ExecutionEventPayload[] }>>(`/executions/${executionId}/timeline`),
        ]);
        if (cancelled) return;
        setError(null);
        setStatus(execution.data.data.execution.status);
        setSnapshot(execution.data.data.execution.snapshot);
        setRunError(errorMessageOf(execution.data.data.execution.error));
        addLogs(timeline.data.data.logs);
      } catch {
        if (!cancelled) setError("Couldn't load this execution");
      }
    }

    const socket = getSocket();

    // a reconnect starts with no rooms, so every connect watches again and refills the gap from history
    const watch = async (): Promise<void> => {
      const reply: WatchReply = await socket.emitWithAck(SOCKET_EVENTS.watchExecution, executionId);
      
      if (cancelled) return;
      if (reply.ok) void loadHistory();
      else setError(reply.error ?? "Couldn't watch this execution");
    };

    const onConnect = (): void => void watch();
    
    const onEvent = (event: ExecutionEventPayload): void => {
      if (event.executionId === executionId) addLogs([event]);
    };

    const onStatus = (payload: ExecutionStatusPayload): void => {
      if (payload.executionId === executionId && !cancelled) setStatus(payload.status);
    };

    socket.on("connect", onConnect);
    socket.on(SOCKET_EVENTS.executionEvent, onEvent);
    socket.on(SOCKET_EVENTS.executionStatus, onStatus);
    if (socket.connected) onConnect();

    return () => {
      cancelled = true;
      socket.off("connect", onConnect);
      socket.off(SOCKET_EVENTS.executionEvent, onEvent);
      socket.off(SOCKET_EVENTS.executionStatus, onStatus);
    };
  }, [executionId]);

  return { logs, status, snapshot, runError, error };
}
