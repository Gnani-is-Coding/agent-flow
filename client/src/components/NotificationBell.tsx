import type { NotificationRecord, NotificationType } from "@agentflow/shared";
import Link from "next/link";
import { useNotifications } from "@/hooks/useNotifications";
import { ROUTES } from "@/lib/routes";

const PANEL_ID = "notifications-panel";
const MAX_BADGE = 9;

const DOT_STYLES: Record<NotificationType, string> = {
  SUCCESS: "bg-emerald-500",
  FAILURE: "bg-red-500",
  ESCALATION: "bg-amber-500",
};

const timeFormat = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function NotificationRow({ notification }: { notification: NotificationRecord }) {
  const { type, title, message, isRead, executionId, createdAt } = notification;
  const body = (
    <>
      <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT_STYLES[type]} ${isRead ? "opacity-30" : ""}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-neutral-900 dark:text-neutral-100">{title}</span>
        <span className="block text-sm text-neutral-600 dark:text-neutral-400">{message}</span>
        <time dateTime={createdAt} className="block text-xs text-neutral-500">
          {timeFormat.format(new Date(createdAt))}
        </time>
      </span>
    </>
  );
  const className = "flex gap-3 px-4 py-3";

  return (
    <li>
      {executionId ? (
        <Link href={`${ROUTES.executions}/${executionId}`} className={`${className} transition hover:bg-neutral-50 dark:hover:bg-neutral-800/50`}>
          {body}
        </Link>
      ) : (
        <div className={className}>{body}</div>
      )}
    </li>
  );
}

export function NotificationBell() {
  const { items, unreadCount, markAllRead } = useNotifications();

  return (
    <>
      <button
        type="button"
        popoverTarget={PANEL_ID}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        className="relative rounded-lg border border-neutral-300 p-2 text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unreadCount > MAX_BADGE ? `${MAX_BADGE}+` : unreadCount}
          </span>
        )}
      </button>

      <div
        id={PANEL_ID}
        popover="auto"
        onToggle={(event) => {
          if (event.newState === "open" && unreadCount > 0) void markAllRead();
        }}
        className="fixed inset-auto right-6 top-16 m-0 w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-neutral-200 bg-white p-0 shadow-lg dark:border-neutral-800 dark:bg-neutral-900"
      >
        <h2 className="border-b border-neutral-200 px-4 py-3 text-sm font-semibold text-neutral-900 dark:border-neutral-800 dark:text-neutral-100">Notifications</h2>
        {items.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-neutral-500 dark:text-neutral-400">Nothing yet.</p>
        ) : (
          <ul className="max-h-96 divide-y divide-neutral-200 overflow-y-auto dark:divide-neutral-800">
            {items.map((notification) => (
              <NotificationRow key={notification.id} notification={notification} />
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
