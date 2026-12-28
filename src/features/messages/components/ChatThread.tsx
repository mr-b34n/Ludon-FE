import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
    ArrowLeft,
    ArrowDown,
    ChatCircleDots,
    Check,
    PaperPlaneRight,
    SidebarSimple,
    ClockCounterClockwise,
    UsersThree,
    Prohibit,
    Image as ImageIcon,
    X,
} from "@phosphor-icons/react";
import type { ConversationDto, DirectMessageDto, SquadDto } from "@/shared/api/types";
import { UserAvatar, Spinner, EmptyState } from "@/shared/components/ui";
import { Lightbox } from "@/shared/components/ui/Lightbox";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import { sanitizeUrl } from "@/shared/utils/sanitizeHtml";
import {
    getLastSeenOutgoingMessageId,
    getMessengerBubbleRadius,
    groupMessagesForDisplay,
    type QuickStartFriend,
} from "../utils/messageHelpers";
import { SquadInviteCard } from "./SquadInviteCard";

const MESSAGE_URL_REGEX = /(https?:\/\/[^\s<>"']+)/gi;

function renderMessageContent(content: string, isMine: boolean): React.ReactNode {
    if (!content) return content;
    const parts = content.split(MESSAGE_URL_REGEX);
    if (parts.length <= 1) return content;

    return parts.map((part, idx) => {
        if (!/^https?:\/\//i.test(part)) {
            return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        const trimmed = part.replace(/[.,!?;:]+$/, "");
        const trailing = part.slice(trimmed.length);
        const safeHref = sanitizeUrl(trimmed, true);
        if (!safeHref) {
            return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        return (
            <React.Fragment key={idx}>
                <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className={
                        isMine
                            ? "underline decoration-white/75 hover:decoration-white break-all"
                            : "text-primary underline hover:opacity-80 break-all"
                    }
                >
                    {trimmed}
                </a>
                {trailing}
            </React.Fragment>
        );
    });
}

interface ChatThreadProps {
    selectedConv: ConversationDto | null;
    isPeerOnline: boolean;
    isPeerTyping: boolean;
    isPeerBlocked: boolean;
    currentUserId?: string;
    messages: DirectMessageDto[];
    loadingMsgs: boolean;
    hasMoreMessages: boolean;
    loadingOlder: boolean;
    draft: string;
    sending: boolean;
    sendingInvite?: boolean;
    uploadingImage?: boolean;
    pendingImageFile?: File | null;
    pendingImagePreviewUrl?: string | null;
    errorMsg: string | null;
    isDossierOpen: boolean;
    quickFriends: QuickStartFriend[];
    myOpenSquads: SquadDto[];
    joiningSquadId: string | null;
    onBack: () => void;
    onToggleDossier: () => void;
    onOpenProfile: (username: string) => void;
    onOpenSquad: () => void;
    onLoadOlder: () => Promise<boolean | void>;
    onDraftChange: (value: string) => void;
    onSend: () => void;
    onSelectImage?: (file: File) => void;
    onClearImage?: () => void;
    onSendSquadInvite: (squadId: string) => void;
    onJoinSquad: (squadId: string) => void;
    onOpenInvitePicker?: () => void;
    onNearBottomChange?: (nearBottom: boolean) => void;
    onDismissError?: () => void;
    onStartChatWithUserId: (userId: string) => void;
}

export const ChatThread: React.FC<ChatThreadProps> = ({
    selectedConv,
    isPeerOnline,
    isPeerTyping,
    isPeerBlocked,
    currentUserId,
    messages,
    loadingMsgs,
    hasMoreMessages,
    loadingOlder,
    draft,
    sending,
    sendingInvite = false,
    uploadingImage = false,
    pendingImageFile = null,
    pendingImagePreviewUrl = null,
    errorMsg,
    isDossierOpen,
    quickFriends,
    myOpenSquads,
    joiningSquadId,
    onBack,
    onToggleDossier,
    onOpenProfile,
    onOpenSquad,
    onLoadOlder,
    onDraftChange,
    onSend,
    onSelectImage,
    onClearImage,
    onSendSquadInvite,
    onJoinSquad,
    onOpenInvitePicker,
    onNearBottomChange,
    onDismissError,
    onStartChatWithUserId,
}) => {
    const { t } = useTranslation();
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const invitePickerRef = useRef<HTMLDivElement>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);

    const prevConvIdRef = useRef<string | null>(null);
    const prevLastMsgIdRef = useRef<string | null>(null);
    const prevScrollHeightRef = useRef<number | null>(null);
    const isNearBottomRef = useRef(true);

    const [showJumpToBottom, setShowJumpToBottom] = useState(false);
    const [hasUnseenBelow, setHasUnseenBelow] = useState(false);
    const [invitePickerConvId, setInvitePickerConvId] = useState<string | null>(null);
    const [activeMobileTimeMsgId, setActiveMobileTimeMsgId] = useState<string | null>(null);
    const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
    const isInvitePickerOpen = Boolean(selectedConv && invitePickerConvId === selectedConv.id);

    const closeInvitePicker = useCallback(() => {
        setInvitePickerConvId(null);
    }, []);

    useClickOutside(invitePickerRef, closeInvitePicker, isInvitePickerOpen);

    const displayItems = useMemo(() => groupMessagesForDisplay(messages, undefined, t), [messages, t]);
    const lastSeenOutgoingId = useMemo(
        () => getLastSeenOutgoingMessageId(messages, currentUserId),
        [messages, currentUserId]
    );
    const lastOutgoingId = useMemo(() => {
        if (!currentUserId) return null;
        for (let i = messages.length - 1; i >= 0; i--) {
            if (messages[i].senderId === currentUserId) return messages[i].id;
        }
        return null;
    }, [messages, currentUserId]);

    // Auto-resize composer textarea on draft, conversation switch, or width change
    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        const resize = () => {
            el.style.height = "auto";
            el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
        };
        resize();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(resize);
        observer.observe(el);
        return () => observer.disconnect();
    }, [draft, selectedConv?.id]);

    // Clear stale scroll restoration snapshot whenever active conversation changes
    useEffect(() => {
        prevScrollHeightRef.current = null;
        isNearBottomRef.current = true;
        onNearBottomChange?.(true);
    }, [selectedConv?.id, onNearBottomChange]);

    // Focus composer when selecting a conversation on desktop
    useEffect(() => {
        if (selectedConv?.id && window.innerWidth >= 768) {
            textareaRef.current?.focus();
        }
    }, [selectedConv?.id]);

    // Preserve scroll position on prepend OR auto-scroll on conversation switch / new bottom message
    useLayoutEffect(() => {
        const container = scrollContainerRef.current;
        if (!container || !selectedConv) return;

        const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
        const lastMsgId = lastMsg?.id ?? null;

        if (prevConvIdRef.current !== selectedConv.id && !loadingMsgs) {
            prevConvIdRef.current = selectedConv.id;
            prevLastMsgIdRef.current = lastMsgId;
            prevScrollHeightRef.current = null;
            container.scrollTop = container.scrollHeight;
            isNearBottomRef.current = true;
            onNearBottomChange?.(true);
            setShowJumpToBottom(false);
            setHasUnseenBelow(false);
            return;
        }

        if (prevScrollHeightRef.current !== null) {
            const delta = container.scrollHeight - prevScrollHeightRef.current;
            container.scrollTop += Math.max(0, delta);
            prevScrollHeightRef.current = null;
            return;
        }

        if (lastMsgId && lastMsgId !== prevLastMsgIdRef.current) {
            prevLastMsgIdRef.current = lastMsgId;
            const isMine = lastMsg?.senderId === currentUserId;
            if (isNearBottomRef.current || isMine) {
                messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
                setHasUnseenBelow(false);
            } else {
                setHasUnseenBelow(true);
            }
        }
    }, [messages, selectedConv, loadingMsgs, currentUserId, onNearBottomChange]);

    useLayoutEffect(() => {
        if (isPeerTyping && isNearBottomRef.current) {
            messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
        }
    }, [isPeerTyping]);

    const handleScroll = () => {
        const container = scrollContainerRef.current;
        if (!container) return;
        const distanceFromBottom =
            container.scrollHeight - container.scrollTop - container.clientHeight;
        const nearBottom = distanceFromBottom < 140;
        if (isNearBottomRef.current !== nearBottom) {
            onNearBottomChange?.(nearBottom);
        }
        isNearBottomRef.current = nearBottom;
        setShowJumpToBottom(distanceFromBottom > 280);
        if (nearBottom) {
            setHasUnseenBelow(false);
        }
    };

    const handleTriggerLoadOlder = async () => {
        const container = scrollContainerRef.current;
        if (container) {
            prevScrollHeightRef.current = container.scrollHeight;
        }
        const loaded = await onLoadOlder();
        if (loaded === false) {
            prevScrollHeightRef.current = null;
        }
    };

    const scrollToBottom = () => {
        isNearBottomRef.current = true;
        onNearBottomChange?.(true);
        messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
        setHasUnseenBelow(false);
    };

    const canSend = Boolean(draft.trim() || pendingImageFile) && !uploadingImage;

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSend) {
                onSend();
            }
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
        if (!onSelectImage) return;
        const items = e.clipboardData?.items;
        if (!items) return;
        for (const item of Array.from(items)) {
            if (item.type.startsWith("image/")) {
                const file = item.getAsFile();
                if (file) {
                    e.preventDefault();
                    onSelectImage(file);
                    return;
                }
            }
        }
    };

    if (!selectedConv) {
        const onlineQuick = quickFriends.filter((f) => f.isOnline).slice(0, 4);
        const suggestedFriends = onlineQuick.length > 0 ? onlineQuick : quickFriends.slice(0, 4);

        return (
            <section className="hidden md:flex flex-1 min-w-0 flex-col items-center justify-center bg-bg px-8 text-center">
                <div className="max-w-sm w-full space-y-3">
                    {errorMsg && (
                        <div className="px-4 py-2.5 rounded-2xl bg-accent-500/12 text-red-600 dark:text-accent-400 text-xs font-medium">
                            {errorMsg}
                        </div>
                    )}
                    <EmptyState
                        variant="default"
                        className="px-6 py-7 rounded-[26px] ring-1 ring-border dark:ring-white/[0.08]"
                        icon={<ChatCircleDots />}
                        title={t("messages.thread.selectPromptTitle")}
                        description={t("messages.thread.selectPromptDesc")}
                        action={
                            suggestedFriends.length > 0 ? (
                                <div className="pt-3 mt-1 border-t border-border-subtle dark:border-white/[0.06] space-y-2.5 w-full">
                                    <p className="text-[11px] font-semibold text-text-faint">
                                        {t("messages.thread.quickStartFriends")}
                                    </p>
                                    <div className="flex flex-wrap items-center justify-center gap-2">
                                        {suggestedFriends.map((friend) => (
                                            <button
                                                key={friend.id}
                                                type="button"
                                                onClick={() => onStartChatWithUserId(friend.id)}
                                                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-surface-inner hover:bg-surface-hover ring-1 ring-border/80 dark:ring-white/[0.08] text-xs font-semibold text-text cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                            >
                                                <UserAvatar
                                                    src={friend.avatarUrl}
                                                    name={friend.name}
                                                    className="w-6 h-6"
                                                    textClassName="text-[10px]"
                                                    status={friend.isOnline ? "online" : undefined}
                                                    statusClassName="-bottom-0.5 -right-0.5 bg-success-500 ring-surface-inner"
                                                />
                                                <span className="max-w-[110px] truncate">{friend.name}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ) : undefined
                        }
                    />
                </div>
            </section>
        );
    }

    return (
        <section className="flex flex-1 min-w-0 flex-col h-full relative overflow-hidden bg-bg">
            {/* Subtle top scroll fade under the Dynamic Island */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-bg via-bg/70 to-transparent z-10"
            />

            {/* FLOATING DYNAMIC ISLAND CONVERSATION HEADER */}
            <header className="pointer-events-none absolute top-3 inset-x-3 z-20 flex justify-center">
                <div
                    className={cn(
                        "pointer-events-auto flex items-center justify-between gap-2.5 h-[54px] pl-2 pr-2 rounded-full",
                        "bg-surface/90 dark:bg-surface/88 backdrop-blur-xl",
                        "ring-1 ring-border dark:ring-white/[0.10]",
                        "shadow-[0_8px_24px_-8px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_38px_-10px_rgba(0,0,0,0.8)]",
                        "w-full sm:w-auto sm:min-w-[300px] sm:max-w-[min(92%,500px)]"
                    )}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        <button
                            type="button"
                            onClick={onBack}
                            aria-label={t("messages.thread.backAria")}
                            className="md:hidden w-9 h-9 rounded-full hover:bg-surface-hover flex items-center justify-center text-text-muted hover:text-text cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <ArrowLeft weight="bold" className="size-4" />
                        </button>

                        <button
                            type="button"
                            onClick={() => onOpenProfile(selectedConv.peer.username)}
                            title={t("messages.thread.viewProfile")}
                            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer rounded-full pr-2 py-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <UserAvatar
                                src={selectedConv.peer.avatarUrl}
                                name={selectedConv.peer.name}
                                className="w-9 h-9"
                                textClassName="text-xs"
                                status={isPeerOnline ? "online" : undefined}
                                statusClassName="bg-success-500"
                            />

                            <div className="min-w-0">
                                <p className="text-[14px] font-bold tracking-[-0.01em] text-text truncate leading-tight">
                                    {selectedConv.peer.name}
                                </p>
                                <p className="text-[11.5px] truncate leading-tight mt-0.5">
                                    {isPeerTyping ? (
                                        <span className="text-primary font-medium">
                                            {t("messages.thread.typingStatus")}
                                        </span>
                                    ) : isPeerOnline ? (
                                        <span className="text-emerald-700 dark:text-success-400 font-medium inline-flex items-center gap-1">
                                            <span className="w-1.5 h-1.5 rounded-full bg-success-500 inline-block" />
                                            {t("messages.thread.onlineStatus")}
                                        </span>
                                    ) : (
                                        <span className="text-text-faint">
                                            @{selectedConv.peer.username}
                                        </span>
                                    )}
                                </p>
                            </div>
                        </button>
                    </div>

                    <div className="flex items-center shrink-0 pl-2 border-l border-border-subtle dark:border-white/[0.08]">
                        <button
                            type="button"
                            onClick={onToggleDossier}
                            aria-label={t("messages.thread.toggleDossierAria")}
                            aria-pressed={isDossierOpen}
                            title={t("messages.thread.dossierTitle")}
                            className={cn(
                                "w-9 h-9 rounded-full flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                isDossierOpen
                                    ? "bg-primary-soft text-primary dark:bg-primary/20 dark:text-primary"
                                    : "text-text-muted hover:text-text hover:bg-surface-hover"
                            )}
                        >
                            <SidebarSimple className="size-[18px]" weight={isDossierOpen ? "fill" : "regular"} />
                        </button>
                    </div>
                </div>
            </header>

            {/* Messages Scroll Viewport (glides seamlessly under the Dynamic Island) */}
            <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className={cn(
                    "flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 lg:px-8 pt-20",
                    errorMsg ? "pb-32" : "pb-24"
                )}
            >
                <div className="max-w-3xl mx-auto w-full min-h-full flex flex-col">
                    {loadingMsgs ? (
                        <div
                            aria-label={t("messages.thread.loadingMessages")}
                            className="flex-1 flex flex-col justify-end gap-2.5 py-6"
                        >
                            <div className="flex items-end gap-2">
                                <div className="w-7 h-7 rounded-full bg-surface-inner shrink-0" />
                                <div className="h-9 w-48 rounded-[20px] rounded-bl-[4px] bg-surface dark:bg-surface-inner shadow-none ring-1 ring-border/70 dark:ring-white/[0.06]" />
                            </div>
                            <div className="flex items-end gap-2 pl-9">
                                <div className="h-9 w-64 rounded-[20px] rounded-tl-[4px] bg-surface dark:bg-surface-inner shadow-none ring-1 ring-border/70 dark:ring-white/[0.06]" />
                            </div>
                            <div className="flex justify-end mt-2">
                                <div className="h-9 w-52 rounded-[20px] rounded-br-[4px] bg-primary/20 dark:bg-primary/25" />
                            </div>
                            <div className="flex justify-end">
                                <div className="h-9 w-36 rounded-[20px] rounded-tr-[4px] bg-primary/20 dark:bg-primary/25" />
                            </div>
                            <div className="flex items-end gap-2 mt-2">
                                <div className="w-7 h-7 rounded-full bg-surface-inner shrink-0" />
                                <div className="h-9 w-44 rounded-[20px] bg-surface dark:bg-surface-inner shadow-none ring-1 ring-border/70 dark:ring-white/[0.06]" />
                            </div>
                        </div>
                    ) : (
                        <>
                            {hasMoreMessages && (
                                <div className="flex justify-center pb-4">
                                    <button
                                        type="button"
                                        disabled={loadingOlder}
                                        onClick={() => void handleTriggerLoadOlder()}
                                        className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-surface/90 dark:bg-surface-inner/90 shadow-none backdrop-blur-md hover:bg-surface-hover disabled:opacity-50 ring-1 ring-border dark:ring-white/[0.08] text-xs font-semibold text-text-muted hover:text-text cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                    >
                                        {loadingOlder ? (
                                            <Spinner size={14} className="text-primary" />
                                        ) : (
                                            <ClockCounterClockwise weight="bold" className="size-3.5" />
                                        )}
                                        <span>
                                            {loadingOlder
                                                ? t("messages.thread.loadingOlder")
                                                : t("messages.thread.loadOlder")}
                                        </span>
                                    </button>
                                </div>
                            )}

                            {messages.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
                                    <EmptyState
                                        variant="default"
                                        className="px-6 py-5 rounded-3xl dark:bg-surface-inner ring-1 ring-border dark:ring-white/[0.08] max-w-xs"
                                        icon={
                                            <UserAvatar
                                                src={selectedConv.peer.avatarUrl}
                                                name={selectedConv.peer.name}
                                                className="w-14 h-14"
                                                textClassName="text-base"
                                            />
                                        }
                                        iconClassName="bg-transparent w-14 h-14 p-0"
                                        title={selectedConv.peer.name}
                                        description={t("messages.thread.emptyThread", {
                                            username: selectedConv.peer.username,
                                        })}
                                    />
                                </div>
                            ) : (
                                <div className="flex-1 flex flex-col justify-end">
                                    {displayItems.map((item) => {
                                        if (item.type === "date") {
                                            return (
                                                <div
                                                    key={item.key}
                                                    className="flex justify-center my-4 first:mt-1"
                                                >
                                                    <span className="px-3 py-1 rounded-full bg-surface/90 dark:bg-surface-inner/90 shadow-none backdrop-blur-md ring-1 ring-border/80 dark:ring-white/[0.08] text-text-muted text-[11px] font-semibold tabular-nums">
                                                        {item.label}
                                                    </span>
                                                </div>
                                            );
                                        }

                                        const { message: msg, position, showAvatar } = item;
                                        const isMine = msg.senderId === currentUserId;
                                        const isClusterStart =
                                            position === "single" || position === "first";
                                        const formattedTime = new Date(
                                            msg.createdAt
                                        ).toLocaleTimeString([], {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                        });
                                        const showSeenAvatar =
                                            isMine && msg.id === lastSeenOutgoingId;
                                        const showSentIndicator =
                                            isMine &&
                                            msg.id === lastOutgoingId &&
                                            msg.id !== lastSeenOutgoingId;

                                        return (
                                            <div
                                                key={msg.id}
                                                className={cn(
                                                    "flex flex-col",
                                                    isClusterStart ? "mt-3 first:mt-0" : "mt-[2px]",
                                                    isMine ? "items-end" : "items-start"
                                                )}
                                            >
                                                <div
                                                    className={cn(
                                                        "group flex items-end gap-2 max-w-[82%] sm:max-w-[66%]",
                                                        isMine ? "justify-end" : "justify-start"
                                                    )}
                                                >
                                                    {!isMine && (
                                                        <div className="w-7 shrink-0">
                                                            {showAvatar && (
                                                                <UserAvatar
                                                                    src={selectedConv.peer.avatarUrl}
                                                                    name={selectedConv.peer.name}
                                                                    className="w-7 h-7"
                                                                    textClassName="text-[10px]"
                                                                />
                                                            )}
                                                        </div>
                                                    )}

                                                    {isMine && msg.messageType !== "squad_invite" && (
                                                        <span className="hidden sm:inline-block opacity-0 group-hover:opacity-100 text-[10.5px] text-text-faint tabular-nums select-none shrink-0 self-center">
                                                            {formattedTime}
                                                        </span>
                                                    )}

                                                    {msg.messageType === "squad_invite" ? (
                                                        <SquadInviteCard
                                                            message={msg}
                                                            isMine={isMine}
                                                            formattedTime={formattedTime}
                                                            isJoining={
                                                                Boolean(msg.squadId) &&
                                                                joiningSquadId === msg.squadId
                                                            }
                                                            onJoinSquad={onJoinSquad}
                                                            onOpenSquad={onOpenSquad}
                                                        />
                                                    ) : (
                                                        /* Messenger-style clean stacked bubble (rounded-[20px] with tight 4px inner corners) */
                                                        <div
                                                            title={formattedTime}
                                                            onClick={() =>
                                                                setActiveMobileTimeMsgId((prev) =>
                                                                    prev === msg.id ? null : msg.id
                                                                )
                                                            }
                                                            className={cn(
                                                                "text-[14px] leading-[1.45] break-words whitespace-pre-wrap overflow-hidden",
                                                                msg.imageUrl ? "p-1.5" : "px-3.5 py-2",
                                                                getMessengerBubbleRadius(isMine, position),
                                                                isMine
                                                                    ? "bg-primary text-white"
                                                                    : "bg-surface dark:bg-surface-inner shadow-none text-text ring-1 ring-border/75 dark:ring-white/[0.06]"
                                                            )}
                                                        >
                                                            {(() => {
                                                                const safeImg = msg.imageUrl
                                                                    ? sanitizeUrl(msg.imageUrl, true)
                                                                    : null;
                                                                return (
                                                                    <>
                                                                        {safeImg && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    setLightboxImageUrl(safeImg);
                                                                                }}
                                                                                className="block rounded-2xl overflow-hidden cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
                                                                            >
                                                                                <img
                                                                                    src={safeImg}
                                                                                    alt={
                                                                                        msg.content ||
                                                                                        t("messages.thread.imageAlt")
                                                                                    }
                                                                                    loading="lazy"
                                                                                    className="max-w-[260px] sm:max-w-[300px] max-h-[320px] w-auto h-auto object-cover block"
                                                                                />
                                                                            </button>
                                                                        )}
                                                                        {msg.content && (
                                                                            <div className={safeImg ? "px-2 pt-1.5 pb-0.5" : undefined}>
                                                                                {renderMessageContent(msg.content, isMine)}
                                                                            </div>
                                                                        )}
                                                                    </>
                                                                );
                                                            })()}
                                                        </div>
                                                    )}

                                                    {!isMine && msg.messageType !== "squad_invite" && (
                                                        <span className="hidden sm:inline-block opacity-0 group-hover:opacity-100 text-[10.5px] text-text-faint tabular-nums select-none shrink-0 self-center">
                                                            {formattedTime}
                                                        </span>
                                                    )}
                                                </div>

                                                {activeMobileTimeMsgId === msg.id &&
                                                    msg.messageType !== "squad_invite" && (
                                                        <span
                                                            className={cn(
                                                                "sm:hidden text-[10.5px] text-text-faint tabular-nums mt-0.5 select-none",
                                                                isMine ? "pr-1" : "pl-9"
                                                            )}
                                                        >
                                                            {formattedTime}
                                                        </span>
                                                    )}

                                                {/* Messenger-style Seen mini-avatar / Sent check */}
                                                {showSeenAvatar && (
                                                    <div
                                                        className="mt-1 pr-0.5 flex items-center justify-end"
                                                        title={t("messages.thread.readAria")}
                                                    >
                                                        <UserAvatar
                                                            src={selectedConv.peer.avatarUrl}
                                                            name={selectedConv.peer.name}
                                                            className="w-4 h-4"
                                                            textClassName="text-[8px]"
                                                        />
                                                    </div>
                                                )}
                                                {showSentIndicator && (
                                                    <div
                                                        className="mt-1 pr-0.5 flex items-center justify-end"
                                                        title={t("messages.thread.sentAria")}
                                                    >
                                                        <span className="w-4 h-4 rounded-full bg-surface-inner ring-1 ring-border-subtle/80 text-text-faint flex items-center justify-center">
                                                            <Check weight="bold" className="size-2.5" />
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                            <div
                                aria-hidden={!isPeerTyping}
                                onTransitionEnd={(e) => {
                                    if (
                                        e.propertyName === "grid-template-rows" &&
                                        isPeerTyping &&
                                        isNearBottomRef.current
                                    ) {
                                        messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
                                    }
                                }}
                                className={cn(
                                    "grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out",
                                    isPeerTyping
                                        ? "grid-rows-[1fr] opacity-100 mt-3"
                                        : "grid-rows-[0fr] opacity-0 mt-0 pointer-events-none"
                                )}
                            >
                                <div className="overflow-hidden">
                                    <div className="flex items-end gap-2 max-w-[84%] sm:max-w-[70%] py-0.5">
                                        <div className="w-7 shrink-0">
                                            <UserAvatar
                                                src={selectedConv.peer.avatarUrl}
                                                name={selectedConv.peer.name}
                                                className="w-7 h-7"
                                                textClassName="text-[10px]"
                                            />
                                        </div>
                                        <div className="px-3.5 py-2 rounded-[20px] bg-surface dark:bg-surface-inner shadow-none text-text-muted ring-1 ring-border/75 dark:ring-white/[0.06] text-[13px] font-medium">
                                            {t("messages.thread.typingStatus")}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div ref={messagesEndRef} />
                        </>
                    )}
                </div>
            </div>

            {/* Jump-to-Bottom Floating Pill */}
            {(showJumpToBottom || hasUnseenBelow) && (
                <div className="absolute bottom-20 right-5 z-20">
                    <button
                        type="button"
                        onClick={scrollToBottom}
                        aria-label={t("messages.thread.scrollBottomAria")}
                        className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-surface/92 dark:bg-surface-inner/92 backdrop-blur-xl text-text shadow-[0_8px_22px_-6px_rgba(15,23,42,0.16)] dark:shadow-[0_12px_28px_-6px_rgba(0,0,0,0.75)] ring-1 ring-border dark:ring-white/[0.10] hover:bg-surface-hover text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        <ArrowDown weight="bold" className="size-4 text-primary" />
                        {hasUnseenBelow && <span>{t("messages.thread.newMessages")}</span>}
                    </button>
                </div>
            )}

            {/* Floating Bottom Pill Composer + Squad Invite Picker + Circular Send Button */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3.5 sm:px-6 lg:px-8 pb-3.5 pt-6 bg-gradient-to-t from-bg via-bg/85 to-transparent z-20 space-y-2">
                {errorMsg && (
                    <div className="pointer-events-auto max-w-3xl mx-auto w-full flex items-center justify-between gap-2 px-4 py-2 rounded-2xl bg-surface/95 dark:bg-surface/95 ring-1 ring-accent-500/40 text-red-600 dark:text-accent-400 text-xs font-medium shadow-md">
                        <span className="truncate">{errorMsg}</span>
                        {onDismissError && (
                            <button
                                type="button"
                                onClick={onDismissError}
                                className="text-[11px] font-bold text-red-600 dark:text-accent-400 hover:underline shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 rounded"
                            >
                                ✕
                            </button>
                        )}
                    </div>
                )}

                {isPeerBlocked ? (
                    <div className="pointer-events-auto max-w-3xl mx-auto w-full rounded-[26px] bg-surface/95 dark:bg-surface/92 backdrop-blur-xl px-5 py-3 flex items-center justify-center gap-2 ring-1 ring-border dark:ring-white/[0.10] text-xs text-text-muted text-center">
                        <Prohibit className="size-4 text-red-600 dark:text-accent-400 shrink-0" />
                        <span>{t("messages.thread.blockedComposer")}</span>
                    </div>
                ) : (
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (canSend) {
                                onSend();
                            }
                        }}
                        className="pointer-events-auto max-w-3xl mx-auto w-full flex flex-col gap-2 relative"
                    >
                        {pendingImagePreviewUrl && (
                            <div className="self-start ml-1 relative rounded-2xl bg-surface/95 dark:bg-surface-inner/95 p-1.5 ring-1 ring-border dark:ring-white/[0.10] shadow-md">
                                <img
                                    src={pendingImagePreviewUrl}
                                    alt={t("messages.thread.imageAlt")}
                                    className="h-20 w-auto max-w-[160px] rounded-xl object-cover block"
                                />
                                {uploadingImage && (
                                    <div className="absolute inset-1.5 rounded-xl bg-black/50 flex items-center justify-center">
                                        <Spinner size="sm" className="text-white" />
                                    </div>
                                )}
                                {!uploadingImage && onClearImage && (
                                    <button
                                        type="button"
                                        onClick={onClearImage}
                                        aria-label={t("messages.thread.removeImageAria")}
                                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-surface text-text ring-1 ring-border shadow hover:bg-surface-hover flex items-center justify-center cursor-pointer"
                                    >
                                        <X weight="bold" className="size-3" />
                                    </button>
                                )}
                            </div>
                        )}

                        <div className="w-full flex items-end gap-2.5 relative">
                        <div
                            ref={invitePickerRef}
                            className="flex-1 rounded-[26px] bg-surface/95 dark:bg-surface/92 backdrop-blur-xl pl-2 pr-4 py-1.5 flex items-end gap-1.5 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_12px_30px_-8px_rgba(0,0,0,0.75)] ring-1 ring-border dark:ring-white/[0.10] focus-within:ring-primary/70 relative"
                        >
                            {/* Squad Lobby Invite Picker Popover */}
                            {isInvitePickerOpen && (
                                <div className="absolute bottom-full left-0 mb-2.5 w-[290px] sm:w-[320px] max-h-[min(280px,calc(100dvh-200px))] flex flex-col rounded-2xl bg-surface ring-1 ring-border dark:ring-white/[0.10] shadow-[0_12px_32px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_42px_-8px_rgba(0,0,0,0.85)] p-2.5 space-y-2 z-30">
                                    <p className="px-2 pt-0.5 text-xs font-bold text-text flex items-center gap-1.5 shrink-0">
                                        <UsersThree className="size-4 text-primary" />
                                        <span>{t("messages.thread.invitePickerTitle")}</span>
                                    </p>

                                    {myOpenSquads.length === 0 ? (
                                        <div className="px-2 py-2.5 space-y-2.5 text-center">
                                            <p className="text-xs text-text-muted leading-relaxed">
                                                {t("messages.thread.invitePickerEmpty")}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setInvitePickerConvId(null);
                                                    onOpenSquad();
                                                }}
                                                className="w-full h-8 rounded-xl bg-primary-soft text-primary text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                            >
                                                {t("messages.thread.inviteCreateSquad")}
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="space-y-1 min-h-0 flex-1 overflow-y-auto">
                                            {myOpenSquads.map((squad) => (
                                                <button
                                                    key={squad.id}
                                                    type="button"
                                                    disabled={sendingInvite}
                                                    onClick={() => {
                                                        if (sendingInvite) return;
                                                        setInvitePickerConvId(null);
                                                        onSendSquadInvite(squad.id);
                                                    }}
                                                    className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl bg-surface-inner hover:bg-surface-hover text-left cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-xs font-bold text-text truncate">
                                                            {squad.title}
                                                        </p>
                                                        <p className="text-[11px] text-text-muted truncate">
                                                            {squad.gameName} · {squad.region}
                                                        </p>
                                                    </div>
                                                    <span className="text-[11px] font-semibold text-primary tabular-nums shrink-0">
                                                        {squad.memberCount}/{squad.maxMembers}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            <button
                                type="button"
                                disabled={sendingInvite}
                                onClick={() => {
                                    const willOpen = invitePickerConvId !== selectedConv.id;
                                    setInvitePickerConvId(willOpen ? selectedConv.id : null);
                                    if (willOpen) {
                                        onOpenInvitePicker?.();
                                    }
                                }}
                                aria-label={t("messages.thread.inviteSquadAria")}
                                aria-expanded={isInvitePickerOpen}
                                title={t("messages.thread.inviteSquadTitle")}
                                className={cn(
                                    "w-9 h-9 rounded-full flex items-center justify-center shrink-0 mb-0.5 cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70",
                                    isInvitePickerOpen
                                        ? "bg-primary-soft text-primary dark:bg-primary/20"
                                        : "text-text-muted hover:text-text hover:bg-surface-hover"
                                )}
                            >
                                <UsersThree className="size-[19px]" />
                            </button>

                            {onSelectImage && (
                                <>
                                    <input
                                        ref={imageInputRef}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        className="hidden"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            e.target.value = "";
                                            if (file) onSelectImage(file);
                                        }}
                                    />
                                    <button
                                        type="button"
                                        disabled={uploadingImage}
                                        onClick={() => imageInputRef.current?.click()}
                                        aria-label={t("messages.thread.attachImageAria")}
                                        title={t("messages.thread.attachImageTitle")}
                                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 mb-0.5 cursor-pointer text-text-muted hover:text-text hover:bg-surface-hover disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                    >
                                        <ImageIcon className="size-[19px]" />
                                    </button>
                                </>
                            )}

                            <textarea
                                ref={textareaRef}
                                rows={1}
                                value={draft}
                                onChange={(e) => onDraftChange(e.target.value)}
                                onKeyDown={handleKeyDown}
                                onPaste={handlePaste}
                                maxLength={2000}
                                placeholder={t("messages.thread.composerPlaceholder", { name: selectedConv.peer.name })}
                                aria-label={t("messages.thread.composerAria", { name: selectedConv.peer.name })}
                                className="flex-1 max-h-32 overflow-y-auto resize-none bg-transparent py-2 text-[14px] leading-relaxed text-text placeholder:text-text-faint focus:outline-none"
                            />

                            {draft.length >= 1600 && (
                                <span
                                    className={cn(
                                        "text-[11px] tabular-nums pb-2.5 shrink-0",
                                        draft.length >= 1950
                                            ? "text-red-600 dark:text-accent-400 font-semibold"
                                            : "text-text-faint"
                                    )}
                                >
                                    {draft.length}/2000
                                </span>
                            )}
                        </div>

                        <button
                            type="submit"
                            disabled={!canSend}
                            aria-label={t("messages.thread.sendAria")}
                            className="w-11 h-11 rounded-full bg-primary hover:bg-primary-hover text-white shadow-md shadow-primary/20 disabled:bg-surface-inner disabled:text-text-disabled disabled:shadow-none disabled:ring-1 disabled:ring-border/80 dark:disabled:ring-white/[0.08] disabled:cursor-not-allowed flex items-center justify-center cursor-pointer shrink-0 mb-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            {sending || uploadingImage ? (
                                <Spinner size="sm" />
                            ) : (
                                <PaperPlaneRight className="size-4" weight="fill" />
                            )}
                        </button>
                        </div>
                    </form>
                )}
            </div>

            {lightboxImageUrl && (
                <Lightbox
                    images={[lightboxImageUrl]}
                    initialIndex={0}
                    onClose={() => setLightboxImageUrl(null)}
                />
            )}
        </section>
    );
};
