export const NOTIFICATION_TYPES = ["SUCCESS", "FAILURE", "ESCALATION"] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const NOTIFICATION_EVENT = "notification:new"

// dates are ISO strings: this is the JSON the API sends, not the database row
export interface NotificationRecord {
    id: string
    executionId: string | null
    type: NotificationType
    title: string
    message: string
    isRead: boolean
    createdAt: string
}

export interface NotificationList {
    items: NotificationRecord[]
    unreadCount: number
}
