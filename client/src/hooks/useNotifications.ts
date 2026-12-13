import { useCallback, useEffect, useState } from "react";
import { NOTIFICATION_EVENT, type ApiSuccess, type NotificationList, type NotificationRecord } from "@agentflow/shared";
import { useApi } from "@/hooks/useApi";
import { getSocket } from "@/lib/socket";

interface Notifications {
  items: NotificationRecord[];
  unreadCount: number;
  markAllRead: () => Promise<void>;
}

const EMPTY: NotificationList = { items: [], unreadCount: 0 };

export function useNotifications(): Notifications {
  const [list, setList] = useState<NotificationList>(EMPTY);
  const { request: loadNotifications } = useApi<ApiSuccess<NotificationList>>("/notifications", "get");
  const { request: markRead } = useApi("/notifications/read", "post");

  useEffect(() => {
    let cancelled = false;

    // the bell is optional chrome: a failed load returns null and leaves it empty
    loadNotifications().then((res) => {
      if (res && !cancelled) setList(res.data);
    });

    const onNotificationEvent = (notification: NotificationRecord) => {
      setList((cur) => ({ unreadCount: cur.unreadCount + 1, items: [notification,  ...cur.items] }))
    }

    const socket = getSocket()
    socket.on(NOTIFICATION_EVENT, onNotificationEvent)

    return () => {
      cancelled = true;
      socket.off(NOTIFICATION_EVENT, onNotificationEvent)
    };
  }, [loadNotifications]);

  const markAllRead = useCallback(async (): Promise<void> => {
    setList((current) => ({ ...current, unreadCount: 0 }));
    await markRead();
  }, [markRead]);

  return { ...list, markAllRead };
}
