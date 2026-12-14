import type { ConversationDto, DirectMessageDto, FriendshipDto } from "@/shared/api/types";
import { translate, type TranslateFn } from "@/shared/hooks/useTranslate";

export type ConversationFilter = "all" | "unread" | "online";
export type MessageGroupPosition = "single" | "first" | "middle" | "last";

export type MessageDisplayItem =
    | {
          type: "date";
          key: string;
          label: string;
      }
    | {
          type: "message";
          message: DirectMessageDto;
          position: MessageGroupPosition;
          showTime: boolean;
          showAvatar: boolean;
      };

export interface QuickStartFriend {
    id: string;
    username: string;
    name: string;
    avatarUrl: string | null;
    isOnline: boolean;
}

const GROUP_GAP_MS = 5 * 60 * 1000;
const TIME_BREAK_GAP_MS = 15 * 60 * 1000;

export function getMessengerBubbleRadius(
    isMine: boolean,
    position: MessageGroupPosition
): string {
    if (position === "single") {
        return "rounded-[20px]";
    }
    if (isMine) {
        switch (position) {
            case "first":
                return "rounded-[20px] rounded-br-[4px]";
            case "middle":
                return "rounded-[20px] rounded-r-[4px]";
            case "last":
                return "rounded-[20px] rounded-tr-[4px]";
        }
    }
    switch (position) {
        case "first":
            return "rounded-[20px] rounded-bl-[4px]";
        case "middle":
            return "rounded-[20px] rounded-l-[4px]";
        case "last":
            return "rounded-[20px] rounded-tl-[4px]";
    }
}

export function getLastSeenOutgoingMessageId(
    messages: DirectMessageDto[],
    currentUserId: string | undefined
): string | null {
    if (!currentUserId) return null;
    for (let i = messages.length - 1; i >= 0; i--) {
        const msg = messages[i];
        if (msg.senderId === currentUserId && msg.readAt) {
            return msg.id;
        }
    }
    return null;
}

const PEER_GRADIENTS = [
    "from-sky-100 via-blue-50 to-slate-100 dark:from-sky-900 dark:via-blue-950 dark:to-slate-950",
    "from-indigo-100 via-slate-100 to-zinc-100 dark:from-indigo-900 dark:via-slate-900 dark:to-zinc-950",
    "from-emerald-100 via-teal-50 to-slate-100 dark:from-emerald-900 dark:via-teal-950 dark:to-slate-950",
    "from-violet-100 via-purple-50 to-slate-100 dark:from-violet-900 dark:via-purple-950 dark:to-slate-950",
    "from-cyan-100 via-sky-50 to-slate-100 dark:from-cyan-900 dark:via-sky-950 dark:to-slate-950",
    "from-rose-100 via-slate-100 to-zinc-100 dark:from-rose-950 dark:via-slate-900 dark:to-zinc-950",
];

function getLocalDateKey(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function formatDateSeparator(
    date: Date,
    now: Date = new Date(),
    t: TranslateFn = translate
): string {
    const todayKey = getLocalDateKey(now);
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yesterdayKey = getLocalDateKey(yesterday);
    const targetKey = getLocalDateKey(date);

    if (targetKey === todayKey) return t("messages.date.today");
    if (targetKey === yesterdayKey) return t("messages.date.yesterday");

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    if (date.getFullYear() === now.getFullYear()) {
        return `${day}/${month}`;
    }
    return `${day}/${month}/${date.getFullYear()}`;
}

export function groupMessagesForDisplay(
    messages: DirectMessageDto[],
    now: Date = new Date(),
    t: TranslateFn = translate
): MessageDisplayItem[] {
    if (!messages.length) return [];

    const items: MessageDisplayItem[] = [];
    let lastDateKey: string | null = null;

    for (let i = 0; i < messages.length; i++) {
        const current = messages[i];
        const currentDate = new Date(current.createdAt);
        const currentDateKey = getLocalDateKey(currentDate);

        const prev = i > 0 ? messages[i - 1] : null;
        const next = i < messages.length - 1 ? messages[i + 1] : null;

        if (currentDateKey !== lastDateKey) {
            items.push({
                type: "date",
                key: `date-${currentDateKey}`,
                label: formatDateSeparator(currentDate, now, t),
            });
            lastDateKey = currentDateKey;
        } else if (
            prev !== null &&
            Math.abs(currentDate.getTime() - new Date(prev.createdAt).getTime()) > TIME_BREAK_GAP_MS
        ) {
            items.push({
                type: "date",
                key: `time-${current.id}`,
                label: currentDate.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                }),
            });
        }

        const isCurrentText = current.messageType !== "squad_invite";
        const prevSameGroup =
            isCurrentText &&
            prev !== null &&
            prev.messageType !== "squad_invite" &&
            prev.senderId === current.senderId &&
            getLocalDateKey(new Date(prev.createdAt)) === currentDateKey &&
            Math.abs(currentDate.getTime() - new Date(prev.createdAt).getTime()) <= GROUP_GAP_MS;

        const nextSameGroup =
            isCurrentText &&
            next !== null &&
            next.messageType !== "squad_invite" &&
            next.senderId === current.senderId &&
            getLocalDateKey(new Date(next.createdAt)) === currentDateKey &&
            Math.abs(new Date(next.createdAt).getTime() - currentDate.getTime()) <= GROUP_GAP_MS;

        let position: MessageGroupPosition;
        if (prevSameGroup && nextSameGroup) {
            position = "middle";
        } else if (prevSameGroup) {
            position = "last";
        } else if (nextSameGroup) {
            position = "first";
        } else {
            position = "single";
        }

        const isClusterEnd = position === "single" || position === "last";

        items.push({
            type: "message",
            message: current,
            position,
            showTime: isClusterEnd,
            showAvatar: isClusterEnd,
        });
    }

    return items;
}

export function isConversationPeerOnline(
    conv: ConversationDto,
    onlineUserIds: Record<string, boolean>
): boolean {
    return conv.peer.id in onlineUserIds ? onlineUserIds[conv.peer.id] : conv.isOnline;
}

export function filterConversations(
    conversations: ConversationDto[],
    filter: ConversationFilter,
    query: string,
    onlineUserIds: Record<string, boolean>
): ConversationDto[] {
    const normalizedQuery = query.trim().replace(/^@+/, "").toLowerCase();

    return conversations.filter((conv) => {
        if (filter === "unread" && conv.unreadCount <= 0) return false;
        if (filter === "online" && !isConversationPeerOnline(conv, onlineUserIds)) return false;

        if (!normalizedQuery) return true;

        const nameMatch = (conv.peer.name || "").toLowerCase().includes(normalizedQuery);
        const usernameMatch = (conv.peer.username || "").toLowerCase().includes(normalizedQuery);
        const lastMsgMatch = (conv.lastMessage?.content || "").toLowerCase().includes(normalizedQuery);
        return nameMatch || usernameMatch || lastMsgMatch;
    });
}

export function extractQuickStartFriends(
    friends: FriendshipDto[] | undefined,
    currentUserId: string | undefined,
    onlineUserIds: Record<string, boolean>
): QuickStartFriend[] {
    if (!Array.isArray(friends) || friends.length === 0) return [];

    const seen = new Set<string>();
    const result: QuickStartFriend[] = [];

    for (const f of friends) {
        const profile =
            f.friend ||
            f.user ||
            (f.requesterId === currentUserId ? f.addressee : f.requester);
        if (!profile?.id || profile.id === currentUserId || seen.has(profile.id)) continue;

        seen.add(profile.id);
        result.push({
            id: profile.id,
            username: profile.username || "gamer",
            name: profile.name || profile.displayName || profile.username || translate("messages.defaultPlayerName"),
            avatarUrl: profile.avatarUrl || profile.avatar || profile.customAvatar || null,
            isOnline: Boolean(onlineUserIds[profile.id]),
        });
    }

    return result.sort((a, b) => {
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        return a.name.localeCompare(b.name);
    });
}

export function prependUniqueMessages(
    existing: DirectMessageDto[],
    older: DirectMessageDto[]
): DirectMessageDto[] {
    if (!older.length) return existing;
    const existingIds = new Set(existing.map((m) => m.id));
    const uniqueOlder = older.filter((m) => !existingIds.has(m.id));
    return uniqueOlder.length ? [...uniqueOlder, ...existing] : existing;
}

export function appendUniqueMessage(
    existing: DirectMessageDto[],
    incoming: DirectMessageDto
): DirectMessageDto[] {
    if (existing.some((m) => m.id === incoming.id)) return existing;
    return [...existing, incoming];
}

export function getPeerFallbackGradient(seed: string): string {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = (hash * 31 + seed.charCodeAt(i)) | 0;
    }
    return PEER_GRADIENTS[Math.abs(hash) % PEER_GRADIENTS.length];
}
