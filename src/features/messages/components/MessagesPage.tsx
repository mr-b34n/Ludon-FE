import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChatCircleDots } from "@phosphor-icons/react";
import { messagesApi, profilesApi, squadsApi } from "@/shared/api";
import { useFriendsQuery } from "@/shared/api/queries/social.queries";
import type { ConversationDto, DirectMessageDto, UserProfileDto } from "@/shared/api/types";
import { useAuthStore } from "@/features/auth";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { uploadImageToR2 } from "@/shared/services/upload-service";
import { validateImageFile } from "@/shared/utils/image-processor";
import { useMessagesStore } from "../store/useMessagesStore";
import { emitDmTyping } from "@/features/notification/hooks/useNotificationSocket";
import { usePeerDossier } from "../hooks/usePeerDossier";
import {
    appendUniqueMessage,
    extractQuickStartFriends,
    filterConversations,
    isConversationPeerOnline,
    prependUniqueMessages,
    type ConversationFilter,
} from "../utils/messageHelpers";
import { ConversationSidebar } from "./ConversationSidebar";
import { ChatThread } from "./ChatThread";
import { PeerDossierPanel } from "./PeerDossierPanel";

const MESSAGES_PAGE_LIMIT = 30;

export function MessagesPage() {
    const { t } = useTranslation();
    useDocumentTitle(t("messages.pageTitle"));
    const navigate = useNavigate();
    const searchParams = useSearch({ strict: false }) as { userId?: string };
    const currentUser = useAuthStore((s) => s.user);
    const authLoading = useAuthStore((s) => s.loading);

    const onlineUserIds = useMessagesStore((s) => s.onlineUserIds);
    const typingByConversation = useMessagesStore((s) => s.typingByConversation);
    const reconnectTick = useMessagesStore((s) => s.reconnectTick);
    const setActiveConversationId = useMessagesStore((s) => s.setActiveConversationId);
    const mergeOnlineUsers = useMessagesStore((s) => s.mergeOnlineUsers);
    const setUnreadCount = useMessagesStore((s) => s.setUnreadCount);

    const [conversations, setConversations] = useState<ConversationDto[]>([]);
    const [loadingConvs, setLoadingConvs] = useState(true);
    const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
    const [filter, setFilter] = useState<ConversationFilter>("all");

    // Thread messages & pagination
    const [messages, setMessages] = useState<DirectMessageDto[]>([]);
    const [loadingMsgs, setLoadingMsgs] = useState(false);
    const [msgPage, setMsgPage] = useState(1);
    const [hasMoreMessages, setHasMoreMessages] = useState(false);
    const [loadingOlder, setLoadingOlder] = useState(false);

    // Per-conversation drafts, pending images, sending locks, and errors
    const [draftsByConv, setDraftsByConv] = useState<Record<string, string>>({});
    const draftsByConvRef = useRef<Record<string, string>>({});
    const [pendingImageByConv, setPendingImageByConv] = useState<
        Record<string, { file: File; previewUrl: string }>
    >({});
    const pendingImageByConvRef = useRef<
        Record<string, { file: File; previewUrl: string }>
    >({});
    const [uploadingImageByConv, setUploadingImageByConv] = useState<Record<string, boolean>>({});
    const [sendingCountByConv, setSendingCountByConv] = useState<Record<string, number>>({});
    const [sendingInvite, setSendingInvite] = useState(false);
    const sendingInviteRef = useRef(false);
    const sendQueueByConvRef = useRef<Record<string, Promise<void>>>({});
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Right dossier panel (open by default on xl desktop, closed on smaller viewports)
    const [isDossierOpen, setIsDossierOpen] = useState(() =>
        typeof window !== "undefined" ? window.innerWidth >= 1280 : true
    );

    useEffect(() => {
        if (typeof window === "undefined") return;
        const mq = window.matchMedia("(min-width: 1280px)");
        const handleChange = (e: MediaQueryListEvent) => {
            if (!e.matches) {
                setIsDossierOpen(false);
            }
        };
        mq.addEventListener("change", handleChange);
        return () => mq.removeEventListener("change", handleChange);
    }, []);

    // Unified search (local conversations + remote /profiles/search)
    const [userQuery, setUserQuery] = useState("");
    const [searchResults, setSearchResults] = useState<UserProfileDto[]>([]);
    const [searchingUsers, setSearchingUsers] = useState(false);
    const [hasSearchedUsers, setHasSearchedUsers] = useState(false);
    const [searchUsersError, setSearchUsersError] = useState<string | null>(null);

    // Friends list for quick-start rail
    const { data: friendsData } = useFriendsQuery(Boolean(currentUser));
    const queryClient = useQueryClient();

    // User's own open squads for sending Squad lobby invites
    const { data: mySquadsData, refetch: refetchMySquads } = useQuery({
        queryKey: ["squads", "me"],
        queryFn: () => squadsApi.getMine(),
        enabled: Boolean(currentUser),
        staleTime: 30 * 1000,
    });
    const myOpenSquads = useMemo(
        () =>
            Array.isArray(mySquadsData)
                ? mySquadsData.filter((s) => s.status === "open" && s.memberCount < s.maxMembers)
                : [],
        [mySquadsData]
    );
    const [joiningSquadId, setJoiningSquadId] = useState<string | null>(null);

    const handledTargetUserRef = useRef<string | null>(null);
    const openRequestSeqRef = useRef(0);
    const isThreadNearBottomRef = useRef(true);
    const selectedConvIdRef = useRef<string | null>(selectedConvId);
    useEffect(() => {
        selectedConvIdRef.current = selectedConvId;
    }, [selectedConvId]);
    const conversationsRef = useRef<ConversationDto[]>(conversations);
    useEffect(() => {
        conversationsRef.current = conversations;
    }, [conversations]);

    // Sync active conversation into Zustand store for unread suppression
    useEffect(() => {
        setActiveConversationId(selectedConvId);
        return () => setActiveConversationId(null);
    }, [selectedConvId, setActiveConversationId]);

    // Revoke any remaining preview object URLs on unmount
    useEffect(() => {
        const refMap = pendingImageByConvRef.current;
        return () => {
            Object.values(refMap).forEach((entry) => {
                URL.revokeObjectURL(entry.previewUrl);
            });
        };
    }, []);

    // Load conversation list
    useEffect(() => {
        if (!currentUser) return;
        let cancelled = false;
        void Promise.resolve()
            .then(() => {
                if (cancelled) return null;
                setLoadingConvs(true);
                return messagesApi.getConversations();
            })
            .then((list) => {
                if (cancelled || list === null) return;
                const safeList = Array.isArray(list) ? list : [];
                setConversations(safeList);
                const peerIds = safeList.map((c) => c.peer.id);
                const onlinePeers = safeList.filter((c) => c.isOnline).map((c) => c.peer.id);
                if (peerIds.length > 0) {
                    mergeOnlineUsers(peerIds, onlinePeers);
                }
            })
            .catch(() => {
                if (!cancelled) setConversations([]);
            })
            .finally(() => {
                if (!cancelled) setLoadingConvs(false);
            });
        return () => {
            cancelled = true;
        };
    }, [currentUser, mergeOnlineUsers]);

    // Sync Redis presence for friends shown in quick-start rail
    const friendIds = useMemo(() => {
        if (!Array.isArray(friendsData)) return [];
        const ids = new Set<string>();
        for (const f of friendsData) {
            const p =
                f.friend ||
                f.user ||
                (f.requesterId === currentUser?.id ? f.addressee : f.requester);
            if (p?.id && p.id !== currentUser?.id) ids.add(p.id);
        }
        return Array.from(ids);
    }, [friendsData, currentUser?.id]);

    useEffect(() => {
        if (!currentUser || friendIds.length === 0) return;
        let cancelled = false;
        void messagesApi
            .getPresence(friendIds)
            .then((res) => {
                if (!cancelled && Array.isArray(res?.onlineUserIds)) {
                    mergeOnlineUsers(friendIds, res.onlineUserIds);
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [currentUser, friendIds, mergeOnlineUsers]);

    const ensureConversationVisibleUnderFilter = useCallback(
        (conv: ConversationDto) => {
            if (filter === "unread" && conv.unreadCount <= 0) {
                setFilter("all");
            } else if (
                filter === "online" &&
                !isConversationPeerOnline(conv, useMessagesStore.getState().onlineUserIds)
            ) {
                setFilter("all");
            }
        },
        [filter]
    );

    const handleSelectConversation = useCallback((convId: string) => {
        openRequestSeqRef.current += 1;
        setErrorMsg(null);
        setSelectedConvId(convId);
    }, []);

    const openConversationByUserId = useCallback(
        async (targetUserId: string) => {
            if (!currentUser || !targetUserId || targetUserId === currentUser.id) return false;
            setErrorMsg(null);

            const existing = conversationsRef.current.find((c) => c.peer.id === targetUserId);
            if (existing) {
                openRequestSeqRef.current += 1;
                setUserQuery("");
                setSearchResults([]);
                setHasSearchedUsers(false);
                setSearchUsersError(null);
                ensureConversationVisibleUnderFilter(existing);
                setSelectedConvId(existing.id);
                return true;
            }

            const reqId = ++openRequestSeqRef.current;
            try {
                const conv = await messagesApi.getOrCreateConversation(targetUserId);
                if (openRequestSeqRef.current !== reqId) return false;
                setUserQuery("");
                setSearchResults([]);
                setHasSearchedUsers(false);
                setSearchUsersError(null);
                setConversations((prev) => {
                    const exists = prev.some((c) => c.id === conv.id);
                    return exists ? prev : [conv, ...prev];
                });
                ensureConversationVisibleUnderFilter(conv);
                setSelectedConvId(conv.id);
                return true;
            } catch (err: unknown) {
                if (openRequestSeqRef.current !== reqId) return false;
                const msg =
                    err instanceof Error ? err.message : t("messages.errors.openConversation");
                toast.error(msg);
                return false;
            }
        },
        [currentUser, ensureConversationVisibleUnderFilter, t]
    );

    // Open conversation automatically when ?userId=<uuid> is passed
    useEffect(() => {
        const targetId = searchParams?.userId?.trim();
        if (!currentUser || !targetId || targetId === currentUser.id) return;
        if (handledTargetUserRef.current === targetId) return;
        handledTargetUserRef.current = targetId;
        void openConversationByUserId(targetId).then((opened) => {
            if (opened) {
                void navigate({ to: "/messages", replace: true });
            }
        });
    }, [currentUser, searchParams?.userId, openConversationByUserId, navigate]);

    // Load page 1 messages when selecting a conversation
    useEffect(() => {
        if (!selectedConvId || !currentUser) {
            void Promise.resolve().then(() => {
                setMessages([]);
                setMsgPage(1);
                setHasMoreMessages(false);
            });
            return;
        }
        let cancelled = false;

        void Promise.resolve()
            .then(() => {
                if (cancelled) return null;
                setLoadingMsgs(true);
                setErrorMsg(null);
                setMsgPage(1);
                setHasMoreMessages(false);
                return messagesApi.getMessages(selectedConvId, {
                    page: 1,
                    limit: MESSAGES_PAGE_LIMIT,
                });
            })
            .then((res) => {
                if (cancelled || res === null) return;
                const list = Array.isArray(res?.data) ? res.data : [];
                setMessages(list);
                const totalPages = res?.meta?.totalPages ?? 1;
                setHasMoreMessages(1 < totalPages);

                // Mark conversation as read only if unread messages exist
                const targetConv = conversationsRef.current.find((c) => c.id === selectedConvId);
                const hasUnreadInMessages = list.some(
                    (m) => m.recipientId === currentUser.id && !m.readAt
                );
                if ((targetConv && targetConv.unreadCount > 0) || hasUnreadInMessages) {
                    setConversations((prev) =>
                        prev.map((c) =>
                            c.id === selectedConvId ? { ...c, unreadCount: 0 } : c
                        )
                    );
                    void messagesApi.markAsRead(selectedConvId).catch(() => {});
                }
            })
            .catch((err: unknown) => {
                if (!cancelled) {
                    setErrorMsg(
                        err instanceof Error ? err.message : t("messages.errors.loadMessages")
                    );
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingMsgs(false);
            });

        return () => {
            cancelled = true;
        };
    }, [selectedConvId, currentUser, t]);

    // Load older messages (pagination)
    const handleLoadOlder = useCallback(async (): Promise<boolean> => {
        const targetConvId = selectedConvIdRef.current;
        if (!targetConvId || loadingOlder || !hasMoreMessages) return false;
        const nextPage = msgPage + 1;
        setLoadingOlder(true);
        try {
            const res = await messagesApi.getMessages(targetConvId, {
                page: nextPage,
                limit: MESSAGES_PAGE_LIMIT,
            });
            if (selectedConvIdRef.current !== targetConvId) return false;
            const older = Array.isArray(res?.data) ? res.data : [];
            setMessages((prev) => prependUniqueMessages(prev, older));
            setMsgPage(nextPage);
            const totalPages = res?.meta?.totalPages ?? nextPage;
            setHasMoreMessages(nextPage < totalPages);
            return older.length > 0;
        } catch (err: unknown) {
            if (selectedConvIdRef.current === targetConvId) {
                setErrorMsg(
                    err instanceof Error ? err.message : t("messages.errors.loadOlder")
                );
            }
            return false;
        } finally {
            setLoadingOlder(false);
        }
    }, [loadingOlder, hasMoreMessages, msgPage, t]);

    const markActiveConversationRead = useCallback((convId: string) => {
        const targetConv = conversationsRef.current.find((c) => c.id === convId);
        if (!targetConv || targetConv.unreadCount <= 0) return;
        setConversations((prev) =>
            prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c))
        );
        void messagesApi.markAsRead(convId).catch(() => {});
    }, []);

    const handleNearBottomChange = useCallback(
        (nearBottom: boolean) => {
            isThreadNearBottomRef.current = nearBottom;
            if (
                nearBottom &&
                selectedConvIdRef.current &&
                (typeof document === "undefined" || document.visibilityState === "visible")
            ) {
                markActiveConversationRead(selectedConvIdRef.current);
            }
        },
        [markActiveConversationRead]
    );

    useEffect(() => {
        if (typeof document === "undefined") return;
        const onVisibilityChange = () => {
            if (
                document.visibilityState === "visible" &&
                isThreadNearBottomRef.current &&
                selectedConvIdRef.current
            ) {
                markActiveConversationRead(selectedConvIdRef.current);
            }
        };
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => document.removeEventListener("visibilitychange", onVisibilityChange);
    }, [markActiveConversationRead]);

    // Subscribe to realtime Socket.IO DM & read receipts from Zustand store
    useEffect(() => {
        if (!currentUser) return;
        const unsubscribe = useMessagesStore.subscribe((state, prevState) => {
            const msg = state.lastIncomingMessage;
            if (msg && msg !== prevState.lastIncomingMessage) {
                const isViewingSelected = msg.conversationId === selectedConvId;
                const isVisibleAtBottom =
                    isViewingSelected &&
                    isThreadNearBottomRef.current &&
                    (typeof document === "undefined" || document.visibilityState === "visible");

                if (isViewingSelected) {
                    setMessages((prev) => appendUniqueMessage(prev, msg));
                    if (msg.senderId !== currentUser.id && isVisibleAtBottom) {
                        void messagesApi.markAsRead(msg.conversationId).catch(() => {});
                    }
                }

                const convExists = conversationsRef.current.some(
                    (c) => c.id === msg.conversationId
                );
                if (!convExists) {
                    void messagesApi.getConversations().then((list) => {
                        if (Array.isArray(list)) setConversations(list);
                    });
                } else {
                    setConversations((prev) => {
                        const idx = prev.findIndex((c) => c.id === msg.conversationId);
                        if (idx === -1) return prev;
                        const target = prev[idx];
                        const isUnread = msg.senderId !== currentUser.id && !isVisibleAtBottom;
                        const updated: ConversationDto = {
                            ...target,
                            lastMessage: msg,
                            lastMessageAt: msg.createdAt,
                            unreadCount: isUnread ? target.unreadCount + 1 : 0,
                        };
                        const others = prev.filter((c) => c.id !== msg.conversationId);
                        return [updated, ...others];
                    });
                }
            }

            const readEv = state.lastReadEvent;
            if (
                readEv &&
                readEv !== prevState.lastReadEvent &&
                readEv.conversationId === selectedConvId
            ) {
                setMessages((prev) =>
                    prev.map((m) =>
                        m.recipientId === readEv.readerId && !m.readAt
                            ? { ...m, readAt: readEv.readAt }
                            : m
                    )
                );
            }
        });
        return unsubscribe;
    }, [selectedConvId, currentUser]);

    // Re-sync missed conversations/messages after Socket.IO reconnects
    useEffect(() => {
        if (!currentUser || reconnectTick === 0) return;
        let cancelled = false;
        void messagesApi
            .getConversations()
            .then((list) => {
                if (!cancelled && Array.isArray(list)) {
                    setConversations(list);
                }
            })
            .catch(() => {});

        const activeConvId = selectedConvIdRef.current;
        if (activeConvId) {
            void messagesApi
                .getMessages(activeConvId, { page: 1, limit: MESSAGES_PAGE_LIMIT })
                .then((res) => {
                    if (cancelled || selectedConvIdRef.current !== activeConvId) return;
                    const latest = Array.isArray(res?.data) ? res.data : [];
                    setMessages((prev) => {
                        let next = prev;
                        for (const m of latest) {
                            next = appendUniqueMessage(next, m);
                        }
                        return next;
                    });
                })
                .catch(() => {});
        }
        return () => {
            cancelled = true;
        };
    }, [reconnectTick, currentUser]);

    // Debounced remote user search for starting new conversations
    useEffect(() => {
        const trimmed = userQuery.trim();
        const effectiveLength = trimmed.replace(/^@+/, "").length;
        if (!trimmed || effectiveLength < 2) {
            void Promise.resolve().then(() => {
                setSearchResults([]);
                setSearchingUsers(false);
                setHasSearchedUsers(false);
                setSearchUsersError(null);
            });
            return;
        }
        let cancelled = false;
        const timer = window.setTimeout(async () => {
            if (!cancelled) {
                setSearchingUsers(true);
                setSearchUsersError(null);
            }
            try {
                const list = await profilesApi.search(trimmed, 1, 6);
                if (!cancelled) {
                    setSearchResults(
                        (Array.isArray(list) ? list : []).filter(
                            (p) => p.id !== currentUser?.id
                        )
                    );
                    setHasSearchedUsers(true);
                }
            } catch {
                if (!cancelled) {
                    setSearchResults([]);
                    setSearchUsersError(t("messages.errors.searchUsers"));
                    setHasSearchedUsers(true);
                }
            } finally {
                if (!cancelled) setSearchingUsers(false);
            }
        }, 250);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [userQuery, currentUser?.id, t]);

    const selectedConv = useMemo(
        () => conversations.find((c) => c.id === selectedConvId) || null,
        [conversations, selectedConvId]
    );

    const { friendshipStatus: selectedPeerFriendshipStatus } = usePeerDossier(
        selectedConv?.peer.id ?? null
    );
    const isPeerBlocked = selectedPeerFriendshipStatus === "blocked";

    const filteredConversations = useMemo(
        () => filterConversations(conversations, filter, userQuery, onlineUserIds),
        [conversations, filter, userQuery, onlineUserIds]
    );

    const quickFriends = useMemo(
        () => extractQuickStartFriends(friendsData, currentUser?.id, onlineUserIds),
        [friendsData, currentUser?.id, onlineUserIds]
    );

    const totalUnread = useMemo(
        () => conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
        [conversations]
    );

    useEffect(() => {
        if (currentUser && !loadingConvs) {
            setUnreadCount(totalUnread);
        }
    }, [currentUser, loadingConvs, totalUnread, setUnreadCount]);

    const typingActiveTargetRef = useRef<{ convId: string; peerId: string } | null>(null);
    const lastTypingSentAtRef = useRef<number>(0);
    const typingIdleTimerRef = useRef<number | null>(null);

    const stopTypingNow = useCallback(() => {
        if (typingIdleTimerRef.current !== null) {
            window.clearTimeout(typingIdleTimerRef.current);
            typingIdleTimerRef.current = null;
        }
        if (typingActiveTargetRef.current) {
            const { convId, peerId } = typingActiveTargetRef.current;
            typingActiveTargetRef.current = null;
            lastTypingSentAtRef.current = 0;
            emitDmTyping(convId, peerId, false);
        }
    }, []);

    useEffect(() => {
        return () => {
            stopTypingNow();
        };
    }, [selectedConvId, stopTypingNow]);

    const handleDraftChange = useCallback(
        (value: string) => {
            if (!selectedConv) return;
            const convId = selectedConv.id;
            draftsByConvRef.current[convId] = value;
            setDraftsByConv((prev) => ({ ...prev, [convId]: value }));
            if (isPeerBlocked) return;

            if (!value.trim()) {
                stopTypingNow();
                return;
            }

            const now = Date.now();
            const isSameTarget = typingActiveTargetRef.current?.convId === convId;
            if (!isSameTarget || now - lastTypingSentAtRef.current >= 2500) {
                emitDmTyping(convId, selectedConv.peer.id, true);
                typingActiveTargetRef.current = {
                    convId,
                    peerId: selectedConv.peer.id,
                };
                lastTypingSentAtRef.current = now;
            }

            if (typingIdleTimerRef.current !== null) {
                window.clearTimeout(typingIdleTimerRef.current);
            }
            typingIdleTimerRef.current = window.setTimeout(() => {
                stopTypingNow();
            }, 3000);
        },
        [selectedConv, isPeerBlocked, stopTypingNow]
    );

    const handleSelectImage = useCallback(
        (file: File) => {
            const convId = selectedConvIdRef.current;
            if (!convId) return;
            try {
                validateImageFile(file, "direct-message");
            } catch (err: unknown) {
                const msg =
                    err instanceof Error ? err.message : t("messages.errors.uploadImage");
                setErrorMsg(msg);
                toast.error(msg);
                return;
            }
            const existing = pendingImageByConvRef.current[convId];
            if (existing) {
                URL.revokeObjectURL(existing.previewUrl);
            }
            const previewUrl = URL.createObjectURL(file);
            pendingImageByConvRef.current[convId] = { file, previewUrl };
            setPendingImageByConv((prev) => ({ ...prev, [convId]: { file, previewUrl } }));
            setErrorMsg(null);
        },
        [t]
    );

    const handleClearImage = useCallback(() => {
        const convId = selectedConvIdRef.current;
        if (!convId) return;
        const existing = pendingImageByConvRef.current[convId];
        if (existing) {
            URL.revokeObjectURL(existing.previewUrl);
            delete pendingImageByConvRef.current[convId];
        }
        setPendingImageByConv((prev) => {
            if (!prev[convId]) return prev;
            const copy = { ...prev };
            delete copy[convId];
            return copy;
        });
    }, []);

    const handleSend = useCallback(() => {
        const convId = selectedConvIdRef.current;
        if (!convId) return;
        const content = (draftsByConvRef.current[convId] ?? "").trim();
        const pendingImage = pendingImageByConvRef.current[convId] ?? null;
        if (!content && !pendingImage) return;

        stopTypingNow();
        draftsByConvRef.current[convId] = "";
        setDraftsByConv((prev) => ({ ...prev, [convId]: "" }));
        if (pendingImage) {
            delete pendingImageByConvRef.current[convId];
            setPendingImageByConv((prev) => {
                if (!prev[convId]) return prev;
                const copy = { ...prev };
                delete copy[convId];
                return copy;
            });
            setUploadingImageByConv((prev) => ({ ...prev, [convId]: true }));
        }
        setErrorMsg(null);
        setSendingCountByConv((prev) => ({ ...prev, [convId]: (prev[convId] ?? 0) + 1 }));

        const prevChain = sendQueueByConvRef.current[convId] ?? Promise.resolve();
        const nextChain = prevChain
            .catch(() => undefined)
            .then(async () => {
                try {
                    let imageUrl: string | undefined;
                    if (pendingImage) {
                        const uploaded = await uploadImageToR2({
                            file: pendingImage.file,
                            type: "direct-message",
                        });
                        imageUrl = uploaded.imageUrl || uploaded.url;
                        if (!imageUrl) {
                            throw new Error(t("messages.errors.uploadImage"));
                        }
                    }
                    const saved = await messagesApi.sendMessage(
                        convId,
                        content,
                        imageUrl ? { imageUrl } : undefined
                    );
                    if (selectedConvIdRef.current === convId) {
                        setMessages((prev) => appendUniqueMessage(prev, saved));
                    }
                    setConversations((prev) => {
                        const target = prev.find((c) => c.id === convId);
                        if (!target) return prev;
                        const updated: ConversationDto = {
                            ...target,
                            lastMessage: saved,
                            lastMessageAt: saved.createdAt,
                        };
                        return [updated, ...prev.filter((c) => c.id !== convId)];
                    });
                    if (pendingImage) {
                        URL.revokeObjectURL(pendingImage.previewUrl);
                    }
                } catch (err: unknown) {
                    if (content) {
                        const currentNewDraft = draftsByConvRef.current[convId] ?? "";
                        const restored = currentNewDraft.trim()
                            ? `${content}\n${currentNewDraft}`
                            : content;
                        draftsByConvRef.current[convId] = restored;
                        setDraftsByConv((prev) => ({ ...prev, [convId]: restored }));
                    }
                    if (pendingImage && !pendingImageByConvRef.current[convId]) {
                        pendingImageByConvRef.current[convId] = pendingImage;
                        setPendingImageByConv((prev) => ({
                            ...prev,
                            [convId]: pendingImage,
                        }));
                    } else if (pendingImage) {
                        URL.revokeObjectURL(pendingImage.previewUrl);
                    }

                    const errText =
                        err instanceof Error ? err.message : t("messages.errors.sendMessage");
                    if (selectedConvIdRef.current === convId) {
                        setErrorMsg(errText);
                    } else {
                        toast.error(errText);
                    }
                    const targetConv = conversationsRef.current.find((c) => c.id === convId);
                    if (targetConv) {
                        void queryClient.invalidateQueries({
                            queryKey: ["messages", "peer-friendship", targetConv.peer.id],
                        });
                    }
                } finally {
                    if (pendingImage) {
                        setUploadingImageByConv((prev) => {
                            if (!prev[convId]) return prev;
                            const copy = { ...prev };
                            delete copy[convId];
                            return copy;
                        });
                    }
                    setSendingCountByConv((prev) => {
                        const nextCount = Math.max(0, (prev[convId] ?? 1) - 1);
                        if (nextCount === 0) {
                            const copy = { ...prev };
                            delete copy[convId];
                            return copy;
                        }
                        return { ...prev, [convId]: nextCount };
                    });
                }
            });
        sendQueueByConvRef.current[convId] = nextChain;
    }, [queryClient, stopTypingNow, t]);

    const handleSendSquadInvite = useCallback(
        async (squadId: string) => {
            const convId = selectedConvIdRef.current;
            if (!convId || sendingInviteRef.current) return;
            stopTypingNow();
            sendingInviteRef.current = true;
            setSendingInvite(true);
            setErrorMsg(null);

            try {
                const saved = await messagesApi.sendMessage(convId, "", squadId);
                if (selectedConvIdRef.current === convId) {
                    setMessages((prev) => appendUniqueMessage(prev, saved));
                }
                setConversations((prev) => {
                    const target = prev.find((c) => c.id === convId);
                    if (!target) return prev;
                    const updated: ConversationDto = {
                        ...target,
                        lastMessage: saved,
                        lastMessageAt: saved.createdAt,
                    };
                    return [updated, ...prev.filter((c) => c.id !== convId)];
                });
            } catch (err: unknown) {
                const errText =
                    err instanceof Error ? err.message : t("messages.errors.sendMessage");
                if (selectedConvIdRef.current === convId) {
                    setErrorMsg(errText);
                } else {
                    toast.error(errText);
                }
                void refetchMySquads();
            } finally {
                sendingInviteRef.current = false;
                setSendingInvite(false);
            }
        },
        [refetchMySquads, stopTypingNow, t]
    );

    const handleJoinSquad = useCallback(
        async (squadId: string) => {
            if (!squadId || joiningSquadId) return;
            const convId = selectedConvIdRef.current;
            setJoiningSquadId(squadId);
            try {
                const updatedSquad = await squadsApi.join(squadId);
                setMessages((prev) =>
                    prev.map((m) =>
                        m.squadId === squadId && m.squadInvite
                            ? {
                                  ...m,
                                  squadInvite: {
                                      ...m.squadInvite,
                                      isJoined: true,
                                      memberCount:
                                          updatedSquad?.memberCount ??
                                          m.squadInvite.memberCount + 1,
                                      status: updatedSquad?.status ?? m.squadInvite.status,
                                  },
                              }
                            : m
                    )
                );
                void queryClient.invalidateQueries({ queryKey: ["squads"] });
                toast.success(t("messages.toasts.squadJoined"));
            } catch (err: unknown) {
                toast.error(
                    err instanceof Error ? err.message : t("messages.toasts.squadJoinError")
                );
                void queryClient.invalidateQueries({ queryKey: ["squads"] });
                if (convId) {
                    void messagesApi
                        .getMessages(convId, { page: 1, limit: MESSAGES_PAGE_LIMIT })
                        .then((res) => {
                            if (selectedConvIdRef.current !== convId) return;
                            const fresh = Array.isArray(res?.data) ? res.data : [];
                            if (!fresh.length) return;
                            const freshById = new Map(fresh.map((m) => [m.id, m]));
                            setMessages((prev) => prev.map((m) => freshById.get(m.id) ?? m));
                        })
                        .catch(() => {});
                }
            } finally {
                setJoiningSquadId(null);
            }
        },
        [joiningSquadId, queryClient, t]
    );

    const handleOpenProfile = useCallback(
        (username: string) => {
            navigate({
                to: "/profile/$userId",
                params: { userId: `@${username}` },
            });
        },
        [navigate]
    );

    const handleOpenSquad = useCallback(() => {
        navigate({ to: "/squad" });
    }, [navigate]);

    if (!authLoading && !currentUser) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-bg px-6">
                <div className="max-w-md w-full p-8 rounded-[26px] bg-surface ring-1 ring-border dark:ring-white/[0.08] text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-primary-soft text-primary flex items-center justify-center mx-auto">
                        <ChatCircleDots className="size-7" />
                    </div>
                    <div className="space-y-1.5">
                        <h2 className="text-lg font-bold text-text">
                            {t("messages.authGate.title")}
                        </h2>
                        <p className="text-sm text-text-muted leading-relaxed">
                            {t("messages.authGate.description")}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate({ to: "/auth" })}
                        className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        {t("messages.authGate.signInButton")}
                    </button>
                </div>
            </div>
        );
    }

    const selectedPeerOnline = selectedConv
        ? isConversationPeerOnline(selectedConv, onlineUserIds)
        : false;
    const isSelectedPeerTyping = Boolean(
        selectedConv && typingByConversation[selectedConv.id] === selectedConv.peer.id
    );
    const activeDraft = selectedConvId ? (draftsByConv[selectedConvId] ?? "") : "";
    const activePendingImage = selectedConvId ? (pendingImageByConv[selectedConvId] ?? null) : null;
    const isUploadingSelectedImage = Boolean(selectedConvId && uploadingImageByConv[selectedConvId]);
    const isSendingSelected =
        Boolean(selectedConvId && (sendingCountByConv[selectedConvId] ?? 0) > 0) || sendingInvite;

    return (
        <div className="w-full h-full flex bg-bg overflow-hidden md:p-3 lg:p-3.5 md:gap-3 lg:gap-3.5">
            <ConversationSidebar
                conversations={conversations}
                filteredConversations={filteredConversations}
                loadingConvs={loadingConvs}
                selectedConvId={selectedConvId}
                currentUserId={currentUser?.id}
                onlineUserIds={onlineUserIds}
                typingByConversation={typingByConversation}
                totalUnread={totalUnread}
                filter={filter}
                onFilterChange={setFilter}
                userQuery={userQuery}
                onUserQueryChange={setUserQuery}
                searchResults={searchResults}
                searchingUsers={searchingUsers}
                hasSearchedUsers={hasSearchedUsers}
                searchUsersError={searchUsersError}
                onSelectConversation={handleSelectConversation}
                onStartChatWithUserId={(id) => void openConversationByUserId(id)}
            />

            <ChatThread
                selectedConv={selectedConv}
                isPeerOnline={selectedPeerOnline}
                isPeerTyping={isSelectedPeerTyping}
                isPeerBlocked={isPeerBlocked}
                currentUserId={currentUser?.id}
                messages={messages}
                loadingMsgs={loadingMsgs}
                hasMoreMessages={hasMoreMessages}
                loadingOlder={loadingOlder}
                draft={activeDraft}
                sending={isSendingSelected}
                sendingInvite={sendingInvite}
                uploadingImage={isUploadingSelectedImage}
                pendingImageFile={activePendingImage?.file ?? null}
                pendingImagePreviewUrl={activePendingImage?.previewUrl ?? null}
                errorMsg={errorMsg}
                isDossierOpen={isDossierOpen}
                quickFriends={quickFriends}
                myOpenSquads={myOpenSquads}
                joiningSquadId={joiningSquadId}
                onBack={() => {
                    openRequestSeqRef.current += 1;
                    setErrorMsg(null);
                    setSelectedConvId(null);
                }}
                onToggleDossier={() => setIsDossierOpen((v) => !v)}
                onOpenProfile={handleOpenProfile}
                onOpenSquad={handleOpenSquad}
                onLoadOlder={handleLoadOlder}
                onDraftChange={handleDraftChange}
                onSend={handleSend}
                onSelectImage={handleSelectImage}
                onClearImage={handleClearImage}
                onSendSquadInvite={(squadId) => void handleSendSquadInvite(squadId)}
                onJoinSquad={(squadId) => void handleJoinSquad(squadId)}
                onOpenInvitePicker={() => void refetchMySquads()}
                onNearBottomChange={handleNearBottomChange}
                onDismissError={() => setErrorMsg(null)}
                onStartChatWithUserId={(id) => void openConversationByUserId(id)}
            />

            <PeerDossierPanel
                conversation={selectedConv}
                isOnline={selectedPeerOnline}
                isOpen={Boolean(selectedConv) && isDossierOpen}
                onClose={() => setIsDossierOpen(false)}
                onOpenProfile={handleOpenProfile}
                onOpenSquad={handleOpenSquad}
            />
        </div>
    );
}
