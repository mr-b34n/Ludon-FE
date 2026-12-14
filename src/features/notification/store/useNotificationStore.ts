import { create } from "zustand";
import { type NotificationState, type NotificationItem } from "../types";
import { INITIAL_NOTIFICATIONS } from "../constants";
import { translate } from "@/shared/hooks/useTranslate";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";

export * from "../types";

export const useNotificationStore = create<NotificationState>((set, get) => ({
    notifications: INITIAL_NOTIFICATIONS,

    addNotification: (notificationData) => {
        const createdAt = notificationData.createdAt || new Date().toISOString();
        const newNotif: NotificationItem = {
            id: notificationData.id || `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            userId: notificationData.userId || "user-current",
            type: notificationData.type,
            referenceId: notificationData.referenceId || "ref-unknown",
            message: notificationData.message,
            isRead: notificationData.isRead ?? false,
            createdAt,
            timestamp: notificationData.timestamp || formatTimeAgo(createdAt, translate),
            title: notificationData.title || getTitleForType(notificationData.type),
            avatarUrl: notificationData.avatarUrl,
            link: notificationData.link || getLinkForType(notificationData.type, notificationData.referenceId),
        };

        set((state) => ({
            notifications: state.notifications.some((n) => n.id === newNotif.id)
                ? state.notifications.map((n) => (n.id === newNotif.id ? newNotif : n))
                : [newNotif, ...state.notifications],
        }));

        return newNotif;
    },

    listNotifications: (userId = "user-current") => {
        const all = get().notifications;
        if (!userId) return all;
        return all.filter((n) => n.userId === userId || n.userId === "user-current");
    },

    markAsRead: (id) =>
        set((state) => ({
            notifications: state.notifications.map((n) =>
                n.id === id ? { ...n, isRead: true } : n
            ),
        })),

    markAllAsRead: (userId) =>
        set((state) => ({
            notifications: state.notifications.map((n) =>
                (!userId || userId === "user-current" || n.userId === userId || n.userId === "user-current")
                    ? { ...n, isRead: true }
                    : n
            ),
        })),

    deleteNotification: (id) =>
        set((state) => ({
            notifications: state.notifications.filter((n) => n.id !== id),
        })),

    clearRead: () =>
        set((state) => ({
            notifications: state.notifications.filter((n) => !n.isRead),
        })),

    clearAll: () => set({ notifications: [] }),

    setNotifications: (newNotifs) => set({ notifications: newNotifs }),

    isOpen: false,
    setIsOpen: (open) => set({ isOpen: open }),
    toggleOpen: () => set((state) => ({ isOpen: !state.isOpen })),
}));

if (typeof window !== "undefined") {
    (window as unknown as { __notificationStore?: typeof useNotificationStore }).__notificationStore = useNotificationStore;
    const handleAuthCleared = () => {
        useNotificationStore.setState({ notifications: [], isOpen: false });
    };
    window.addEventListener("ludon:auth-cleared", handleAuthCleared);
    window.addEventListener("indieg:auth-cleared", handleAuthCleared);
}

function getTitleForType(type: string): string {
    switch (type) {
        case "comment":
            return translate("notification.storeTitles.comment");
        case "reply":
            return translate("notification.storeTitles.reply");
        case "like":
            return translate("notification.storeTitles.like");
        case "community":
            return translate("notification.storeTitles.community");
        case "mention":
            return translate("notification.storeTitles.mention");
        default:
            return translate("notification.storeTitles.default");
    }
}

function getLinkForType(type: string, refId?: string): string {
    if (type === "community") return refId ? `/community/${refId}` : "/community";
    if (type === "comment" || type === "reply" || type === "like") {
        return refId ? `/post/${refId}` : "/";
    }
    return "/";
}
