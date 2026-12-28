import React from "react";
import {
    ChatCircleDots,
    UserPlus,
} from "@phosphor-icons/react";
import type { ConversationDto, UserProfileDto } from "@/shared/api/types";
import {
    UserAvatar,
    TabBar,
    SearchInput,
    EmptyState,
    Skeleton,
} from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import { cn } from "@/shared/utils/cn";
import {
    isConversationPeerOnline,
    type ConversationFilter,
} from "../utils/messageHelpers";

interface ConversationSidebarProps {
    conversations: ConversationDto[];
    filteredConversations: ConversationDto[];
    loadingConvs: boolean;
    selectedConvId: string | null;
    currentUserId?: string;
    onlineUserIds: Record<string, boolean>;
    typingByConversation: Record<string, string | null>;
    totalUnread: number;
    filter: ConversationFilter;
    onFilterChange: (next: ConversationFilter) => void;
    userQuery: string;
    onUserQueryChange: (value: string) => void;
    searchResults: UserProfileDto[];
    searchingUsers: boolean;
    hasSearchedUsers: boolean;
    searchUsersError: string | null;
    onSelectConversation: (convId: string) => void;
    onStartChatWithUserId: (targetUserId: string) => void;
}

const FILTER_TABS: Array<{ id: ConversationFilter; labelKey: string }> = [
    { id: "all", labelKey: "messages.sidebar.filterAll" },
    { id: "unread", labelKey: "messages.sidebar.filterUnread" },
    { id: "online", labelKey: "messages.sidebar.filterOnline" },
];

export const ConversationSidebar: React.FC<ConversationSidebarProps> = ({
    conversations,
    filteredConversations,
    loadingConvs,
    selectedConvId,
    currentUserId,
    onlineUserIds,
    typingByConversation,
    totalUnread,
    filter,
    onFilterChange,
    userQuery,
    onUserQueryChange,
    searchResults,
    searchingUsers,
    hasSearchedUsers,
    searchUsersError,
    onSelectConversation,
    onStartChatWithUserId,
}) => {
    const { t } = useTranslation();
    const trimmedQuery = userQuery.trim();
    const showRemoteSection =
        searchResults.length > 0 || (!searchingUsers && hasSearchedUsers);

    return (
        <aside
            aria-label={t("messages.sidebar.listAria")}
            className={cn(
                selectedConvId ? "hidden md:flex" : "flex",
                "w-full md:w-[316px] lg:w-[340px] xl:w-[352px] shrink-0 flex-col bg-surface md:rounded-[26px] md:ring-1 md:ring-border dark:md:ring-white/[0.08] md:shadow-[0_6px_24px_-8px_rgba(15,23,42,0.08)] dark:md:shadow-[0_14px_36px_-10px_rgba(0,0,0,0.7)] h-full min-h-0 overflow-hidden"
            )}
        >
            {/* Top Header & Telegram-style Pill Search */}
            <div className="px-4 pt-4 pb-3 space-y-3 shrink-0">
                <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                        <h1 className="text-[18px] font-bold tracking-[-0.02em] text-text truncate">
                            {t("messages.sidebar.title")}
                        </h1>
                        {totalUnread > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-primary text-white text-[11px] font-bold tabular-nums">
                                {totalUnread > 99 ? "99+" : totalUnread}
                            </span>
                        )}
                    </div>
                    <span className="text-[11px] font-medium text-text-faint tabular-nums">
                        {t("messages.sidebar.conversationCount", { count: conversations.length })}
                    </span>
                </div>

                {/* Telegram Rounded-Full Search Pill */}
                <SearchInput
                    value={userQuery}
                    onChange={onUserQueryChange}
                    onKeyDown={(e) => {
                        if (e.key === "Escape" && userQuery) {
                            onUserQueryChange("");
                        }
                    }}
                    placeholder={t("messages.sidebar.searchPlaceholder")}
                    ariaLabel={t("messages.sidebar.searchAria")}
                    loading={searchingUsers}
                    className="h-10 rounded-full border-0 focus-within:ring-2 focus-within:ring-primary/70"
                    inputClassName="text-[13px] py-2"
                />

                {/* Telegram Folder-style Pill Tabs */}
                <TabBar<ConversationFilter>
                    items={FILTER_TABS.map((tab) => ({
                        id: tab.id,
                        label: t(tab.labelKey),
                        badgeDot: tab.id === "unread" && totalUnread > 0,
                    }))}
                    value={filter}
                    onChange={onFilterChange}
                    ariaLabel={t("messages.sidebar.filterAria")}
                    variant="pill"
                    layout="equal"
                    tabClassName="h-7 py-0"
                />
            </div>

            {/* Scrollable Area: Remote User Matches + Conversations */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-4 space-y-3">
                {/* Remote People Search Results */}
                {showRemoteSection && (
                    <div className="space-y-1.5">
                        <p className="px-2 text-[11px] font-semibold text-text-faint">
                            {t("messages.sidebar.playersOnLudon")}
                        </p>
                        {searchResults.length > 0 ? (
                            <div className="rounded-2xl bg-surface-inner p-1 space-y-0.5">
                                {searchResults.map((u) => (
                                    <button
                                        key={u.id}
                                        type="button"
                                        onClick={() => onStartChatWithUserId(u.id)}
                                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-surface-hover text-left cursor-pointer"
                                    >
                                        <UserAvatar
                                            src={u.avatarUrl || u.avatar || u.customAvatar}
                                            name={u.name || u.username}
                                            className="w-9 h-9 shrink-0"
                                            textClassName="text-xs"
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[13px] font-semibold text-text truncate">
                                                {u.name || u.username}
                                            </p>
                                            <p className="text-[11px] text-text-faint truncate">
                                                @{u.username}
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-soft text-primary text-[11px] font-semibold shrink-0">
                                            <UserPlus className="size-3" />
                                            <span>{t("messages.sidebar.messageAction")}</span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div
                                className={cn(
                                    "rounded-2xl bg-surface-inner px-3.5 py-3 text-center text-xs",
                                    searchUsersError ? "text-red-600 dark:text-accent-400" : "text-text-muted"
                                )}
                            >
                                {searchUsersError || t("messages.sidebar.noPlayersFound")}
                            </div>
                        )}
                    </div>
                )}

                {/* Conversations List */}
                <div className="space-y-1">
                    {trimmedQuery && filteredConversations.length > 0 && (
                        <p className="px-2 text-[11px] font-semibold text-text-faint">
                            {t("messages.sidebar.yourConversations")}
                        </p>
                    )}

                    {loadingConvs ? (
                        <div className="space-y-1.5">
                            {Array.from({ length: 5 }).map((_, idx) => (
                                <div
                                    key={idx}
                                    className="flex items-center gap-3 px-3 py-2.5 rounded-2xl"
                                >
                                    <Skeleton step={0} className="w-11 h-11 rounded-full shrink-0" />
                                    <div className="flex-1 min-w-0 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <Skeleton step={1} className="h-3.5 w-1/2" />
                                            <Skeleton step={2} className="h-2.5 w-8 shrink-0" />
                                        </div>
                                        <Skeleton step={3} className="h-3 w-4/5" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : filteredConversations.length === 0 ? (
                        !showRemoteSection && (
                            <EmptyState
                                variant="plain"
                                className="px-6 py-12"
                                icon={<ChatCircleDots />}
                                title={
                                    conversations.length === 0
                                        ? t("messages.sidebar.emptyTitle")
                                        : filter === "unread"
                                          ? t("messages.sidebar.emptyUnread")
                                          : filter === "online"
                                            ? t("messages.sidebar.emptyOnline")
                                            : t("messages.sidebar.emptyFiltered")
                                }
                                description={
                                    conversations.length === 0
                                        ? t("messages.sidebar.emptyDesc")
                                        : t("messages.sidebar.emptyFilteredDesc")
                                }
                            />
                        )
                    ) : (
                        filteredConversations.map((conv) => {
                            const online = isConversationPeerOnline(conv, onlineUserIds);
                            const isSelected = conv.id === selectedConvId;
                            const hasUnread = conv.unreadCount > 0;
                            const isPeerTyping = typingByConversation[conv.id] === conv.peer.id;

                            return (
                                <button
                                    key={conv.id}
                                    type="button"
                                    onClick={() => onSelectConversation(conv.id)}
                                    className={cn(
                                        "w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                        isSelected
                                            ? "bg-primary-soft"
                                            : "hover:bg-surface-hover/85"
                                    )}
                                >
                                    <UserAvatar
                                        src={conv.peer.avatarUrl}
                                        name={conv.peer.name}
                                        className="w-11 h-11"
                                        textClassName="text-xs"
                                        status={online ? "online" : undefined}
                                        statusClassName={cn(
                                            "w-3 h-3 bg-success-500",
                                            isSelected ? "ring-primary-soft" : "ring-surface"
                                        )}
                                    />

                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span
                                                className={cn(
                                                    "text-[13.5px] truncate",
                                                    isSelected || hasUnread
                                                        ? "font-bold text-text"
                                                        : "font-semibold text-text"
                                                )}
                                            >
                                                {conv.peer.name}
                                            </span>
                                            {conv.lastMessage && (
                                                <span
                                                    className={cn(
                                                        "text-[11px] shrink-0 tabular-nums",
                                                        hasUnread
                                                            ? "font-semibold text-primary"
                                                            : isSelected
                                                              ? "text-primary/80 dark:text-text-muted"
                                                              : "text-text-faint"
                                                    )}
                                                >
                                                    {formatTimeAgo(conv.lastMessage.createdAt, t)}
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between gap-2 mt-0.5">
                                            <p
                                                className={cn(
                                                    "text-[12.5px] truncate",
                                                    isPeerTyping
                                                        ? "text-primary font-medium"
                                                        : hasUnread
                                                          ? "font-medium text-text"
                                                          : "text-text-muted"
                                                )}
                                            >
                                                {isPeerTyping
                                                    ? t("messages.sidebar.typingPreview")
                                                    : conv.lastMessage
                                                      ? `${
                                                            conv.lastMessage.senderId ===
                                                            currentUserId
                                                                ? t("messages.sidebar.youPrefix")
                                                                : ""
                                                        }${
                                                                conv.lastMessage.messageType ===
                                                                "squad_invite"
                                                                    ? t(
                                                                          "messages.sidebar.squadInvitePreview",
                                                                          {
                                                                              game:
                                                                                  conv.lastMessage
                                                                                      .squadInvite
                                                                                      ?.gameName ||
                                                                                  "Squad",
                                                                          }
                                                                      )
                                                                    : conv.lastMessage
                                                                            .messageType ===
                                                                          "image" ||
                                                                        conv.lastMessage.imageUrl
                                                                      ? conv.lastMessage.content ||
                                                                        t(
                                                                            "messages.sidebar.imagePreview"
                                                                        )
                                                                      : conv.lastMessage.content
                                                        }`
                                                      : `@${conv.peer.username}`}
                                            </p>
                                            {hasUnread && (
                                                <span className="min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 tabular-nums bg-primary text-white">
                                                    {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </button>
                            );
                        })
                    )}
                </div>
            </div>
        </aside>
    );
};
