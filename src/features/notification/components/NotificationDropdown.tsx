import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { UserAvatar, TabBar, EmptyState } from "@/shared/components/ui";
import { isRealAvatarUrl } from "@/shared/components/ui/avatarUtils";
import { Heart as faHeart, Chat as faComment, At as faAt, UserPlus as faUserPlus, Bell as faBell, Megaphone as faBullhorn, Checks as faCheckDouble, Trash as faTrash, X as faXmark, Circle as faCircle } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useNotificationStore } from "../store/useNotificationStore";
import { notificationApi } from "../api/notificationApi";
import type { NotificationItem, NotificationType } from "../types";
import { sanitizeUrl } from "@/shared/utils/sanitizeHtml";

interface NotificationDropdownProps {
    onClose: () => void;
}

export function NotificationDropdown({ onClose }: NotificationDropdownProps) {
    const { t } = useTranslation();
    const [filter, setFilter] = useState<"all" | "unread">("all");
    const navigate = useNavigate();

    const notifications = useNotificationStore((state) => state.notifications);
    const clearRead = useNotificationStore((state) => state.clearRead);

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    const readCount = notifications.length - unreadCount;
    const filteredNotifications = filter === "all"
        ? notifications
        : notifications.filter((n) => !n.isRead);

    const handleItemClick = (item: NotificationItem) => {
        if (!item.isRead) {
            void notificationApi.markAsRead(item.id);
        }
        if (item.link) {
            if (item.link.startsWith("/") && !item.link.startsWith("//")) {
                navigate({ to: item.link as never });
                onClose();
            } else {
                const safeUrl = sanitizeUrl(item.link, true);
                if (safeUrl) {
                    window.open(safeUrl, "_blank", "noopener,noreferrer");
                    onClose();
                }
            }
        }
    };

    const getIconForType = (type: NotificationType) => {
        switch (type) {
            case "like":
                return <div className="w-7 h-7 rounded-full bg-like/15 text-like flex items-center justify-center text-xs shrink-0"><FontAwesomeIcon icon={faHeart} /></div>;
            case "comment":
            case "reply":
                return <div className="w-7 h-7 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xs shrink-0"><FontAwesomeIcon icon={faComment} /></div>;
            case "mention":
                return <div className="w-7 h-7 rounded-full bg-sky-500/15 text-sky-400 flex items-center justify-center text-xs shrink-0"><FontAwesomeIcon icon={faAt} /></div>;
            case "follow":
                return <div className="w-7 h-7 rounded-full bg-accent-500/15 text-accent-500 flex items-center justify-center text-xs shrink-0"><FontAwesomeIcon icon={faUserPlus} /></div>;
            case "system":
                return <div className="w-7 h-7 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center text-xs shrink-0"><FontAwesomeIcon icon={faBullhorn} /></div>;
            default:
                return <div className="w-7 h-7 rounded-full bg-border/50 text-text-muted flex items-center justify-center text-xs shrink-0"><FontAwesomeIcon icon={faBell} /></div>;
        }
    };

    return (
        <div
            className="fixed sm:absolute top-14 sm:top-12 right-2 sm:right-0 w-[calc(100vw-1rem)] sm:w-96 max-h-[80vh] bg-surface border border-border rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden animate-slide-up"
        >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-hover/50">
                <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-base text-text">{t('notification.title')}</h3>
                    {unreadCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-xs font-bold">
                            {unreadCount} {t('notification.new')}
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-1">
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            onClick={() => void notificationApi.markAllAsRead()}
                            title={t('notification.markAllRead')}
                            className="p-1.5 text-xs font-semibold text-primary hover:bg-primary/10 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faCheckDouble} />
                            <span className="hidden sm:inline">{t('notification.readAll')}</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('common.close')}
                        className="w-7 h-7 rounded-full hover:bg-border/50 text-text-muted hover:text-text flex items-center justify-center text-sm transition-colors cursor-pointer ml-1"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>
            </div>

            <div className="px-4 py-2 border-b border-border bg-surface/80">
                <TabBar<"all" | "unread">
                    items={[
                        { id: "all", label: t('common.all') },
                        { id: "unread", label: t('notification.unread') },
                    ]}
                    value={filter}
                    onChange={setFilter}
                    ariaLabel={t('notification.filterAria', { defaultValue: "Notification filter" })}
                    variant="pill"
                    size="sm"
                />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border/40 scrollbar-thin max-h-[60vh]">
                {filteredNotifications.length === 0 ? (
                    <EmptyState
                        variant="plain"
                        className="py-12"
                        icon={<FontAwesomeIcon icon={faBell} />}
                        iconClassName="w-12 h-12 rounded-full bg-bg text-text-faint text-lg"
                        title={t('notification.empty')}
                        description={filter === "unread" ? t('notification.emptyUnread') : t('notification.emptyAll')}
                    />
                ) : (
                    filteredNotifications.map((item) => (
                        <div
                            key={item.id}
                            onClick={() => handleItemClick(item)}
                            className={`flex items-start gap-3 p-3.5 transition-colors cursor-pointer relative group ${
                                !item.isRead ? "bg-primary-soft/40 hover:bg-primary-soft/60" : "hover:bg-surface-hover/60"
                            }`}
                        >
                            <div className="relative shrink-0">
                                {item.type === "system" && !isRealAvatarUrl(item.avatarUrl) ? (
                                    <div className="w-10 h-10 rounded-full bg-amber-500/15 text-amber-500 flex items-center justify-center text-sm shrink-0">
                                        <FontAwesomeIcon icon={faBullhorn} />
                                    </div>
                                ) : (
                                    <>
                                        <UserAvatar
                                            src={item.avatarUrl}
                                            name={item.title}
                                            alt={item.title}
                                            className="w-10 h-10 ring-1 ring-border"
                                            textClassName="text-sm"
                                        />
                                        <div className="absolute -bottom-1 -right-1">
                                            {getIconForType(item.type)}
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="flex-1 min-w-0 pr-4">
                                <p className="text-xs font-bold text-text line-clamp-1">
                                    {item.title}
                                </p>
                                <p className="text-xs text-text-muted mt-0.5 line-clamp-2 leading-relaxed">
                                    {item.message}
                                </p>
                                <p className="text-[10px] font-semibold text-text-faint mt-1.5">
                                    {item.timestamp}
                                </p>
                            </div>

                            <div className="flex flex-col items-end justify-between self-stretch shrink-0">
                                {!item.isRead && (
                                    <span className="text-[8px] text-primary">
                                        <FontAwesomeIcon icon={faCircle} />
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        void notificationApi.deleteNotification(item.id);
                                    }}
                                    title={t('notification.deleteTitle')}
                                    aria-label={t('notification.deleteTitle')}
                                    className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 p-1 text-text-faint hover:text-like transition-opacity text-xs cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                >
                                    <FontAwesomeIcon icon={faTrash} />
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {notifications.length > 0 && (
                <div className="p-2 border-t border-border bg-surface-hover/30 flex justify-between items-center text-xs">
                    <button
                        type="button"
                        disabled={readCount === 0}
                        onClick={() => {
                            clearRead();
                            void notificationApi.clearReadNotifications();
                        }}
                        className="text-text-faint hover:text-like disabled:opacity-40 disabled:cursor-not-allowed transition-colors px-2 py-1 rounded cursor-pointer"
                    >
                        {t('notification.clearRead', { defaultValue: 'Clear Read' })}
                    </button>
                    <span className="text-text-faint text-[11px] px-2">
                        {t('notification.clickToView')}
                    </span>
                </div>
            )}
        </div>
    );
}
