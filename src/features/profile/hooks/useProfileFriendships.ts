import { useMemo, useState } from "react";
import {
    useFriendsQuery,
    useIncomingFriendRequestsQuery,
    useOutgoingFriendRequestsQuery,
    useBlockedUsersQuery,
    useSendFriendRequestMutation,
    useAcceptFriendRequestMutation,
    useCancelFriendRequestMutation,
    useUnfriendMutation,
    useBlockUserMutation,
    useUnblockUserMutation,
} from "@/shared/api/useQueries";
import type { FriendEntry, FriendRequest } from "../types";
import { extractFriendEntry, extractFriendRequest } from "../utils";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (val?: string | null): val is string => Boolean(val && UUID_REGEX.test(val));

interface UseProfileFriendshipsParams {
    isLoggedIn: boolean;
    currentUserId?: string;
    isOwnProfile: boolean;
    isFriendsTabActive: boolean;
    rawTargetUserId?: string;
    targetUserHandle: string;
    targetUserName: string;
    triggerToast: (isSuccess?: boolean, customMsg?: string) => void;
}

export function useProfileFriendships({
    isLoggedIn,
    currentUserId,
    isOwnProfile,
    isFriendsTabActive,
    rawTargetUserId,
    targetUserHandle,
    targetUserName,
    triggerToast,
}: UseProfileFriendshipsParams) {
    const targetUserId = isUuid(rawTargetUserId) ? rawTargetUserId : "";

    const shouldFetchMySocial = isLoggedIn && (!isOwnProfile || isFriendsTabActive);
    const shouldFetchTargetFriends = isLoggedIn && !isOwnProfile && Boolean(targetUserId);

    const { data: rawMyFriends = [], isLoading: isMyFriendsLoading } = useFriendsQuery(shouldFetchMySocial);
    const { data: rawTargetFriends = [], isLoading: isTargetFriendsLoading } = useFriendsQuery(
        shouldFetchTargetFriends,
        targetUserId
    );
    const { data: rawIncomingRequests = [], isLoading: isIncomingLoading } = useIncomingFriendRequestsQuery(shouldFetchMySocial);
    const { data: rawOutgoingRequests = [], isLoading: isOutgoingLoading } = useOutgoingFriendRequestsQuery(shouldFetchMySocial);
    const { data: rawBlockedUsers = [], isLoading: isBlockedLoading } = useBlockedUsersQuery(shouldFetchMySocial);

    const sendFriendRequestMutation = useSendFriendRequestMutation();
    const acceptFriendRequestMutation = useAcceptFriendRequestMutation();
    const cancelFriendRequestMutation = useCancelFriendRequestMutation();
    const unfriendMutation = useUnfriendMutation();
    const blockUserMutation = useBlockUserMutation();
    const unblockUserMutation = useUnblockUserMutation();

    const myFriendsList = useMemo<FriendEntry[]>(() => {
        if (!Array.isArray(rawMyFriends)) return [];
        return rawMyFriends
            .map((item) => extractFriendEntry(item, currentUserId))
            .filter((f): f is FriendEntry => f !== null);
    }, [rawMyFriends, currentUserId]);

    const friendRequestsList = useMemo<FriendRequest[]>(() => {
        const raw = Array.isArray(rawIncomingRequests)
            ? rawIncomingRequests
            : rawIncomingRequests && typeof rawIncomingRequests === "object"
              ? (rawIncomingRequests as unknown as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).items ||
                (rawIncomingRequests as unknown as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).data ||
                (rawIncomingRequests as unknown as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).requests ||
                []
              : [];
        return raw.map((item) => extractFriendRequest(item)).filter((r): r is FriendRequest => r !== null);
    }, [rawIncomingRequests]);

    const outgoingRequestsList = useMemo<FriendRequest[]>(() => {
        const raw = Array.isArray(rawOutgoingRequests)
            ? rawOutgoingRequests
            : rawOutgoingRequests && typeof rawOutgoingRequests === "object"
              ? (rawOutgoingRequests as unknown as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).items ||
                (rawOutgoingRequests as unknown as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).data ||
                (rawOutgoingRequests as unknown as { items?: unknown[]; data?: unknown[]; requests?: unknown[] }).requests ||
                []
              : [];
        return raw.map((item) => extractFriendRequest(item)).filter((r): r is FriendRequest => r !== null);
    }, [rawOutgoingRequests]);

    const blockedUsersList = useMemo<FriendEntry[]>(() => {
        if (!Array.isArray(rawBlockedUsers)) return [];
        return rawBlockedUsers
            .map((item) => extractFriendEntry(item, currentUserId))
            .filter((b): b is FriendEntry => b !== null);
    }, [rawBlockedUsers, currentUserId]);

    const myFriendUserIds = useMemo(() => {
        const set = new Set<string>();
        myFriendsList.forEach((f) => {
            if (f.userId) set.add(f.userId);
            if (f.id) set.add(f.id);
        });
        return set;
    }, [myFriendsList]);

    const targetFriendsList = useMemo<FriendEntry[]>(() => {
        if (isOwnProfile || !Array.isArray(rawTargetFriends)) return [];
        return rawTargetFriends
            .map((item) => extractFriendEntry(item, targetUserId))
            .filter((f): f is FriendEntry => f !== null)
            .map((f) => ({
                ...f,
                isFriend: Boolean((f.userId && myFriendUserIds.has(f.userId)) || (f.id && myFriendUserIds.has(f.id))),
            }));
    }, [isOwnProfile, rawTargetFriends, targetUserId, myFriendUserIds]);

    const friendsList = isOwnProfile ? myFriendsList : targetFriendsList;
    const isFriendsLoading = isOwnProfile ? isMyFriendsLoading : isTargetFriendsLoading;

    const currentFriendEntry = useMemo(() => {
        if (isOwnProfile) return null;
        return (
            myFriendsList.find((f) => {
                if (targetUserId && (f.userId === targetUserId || f.id === targetUserId)) return true;
                if (f.handle && targetUserHandle && f.handle.replace(/^@/, "").toLowerCase() === targetUserHandle) return true;
                if (f.name && f.name.toLowerCase() === targetUserName) return true;
                return false;
            }) || null
        );
    }, [isOwnProfile, myFriendsList, targetUserId, targetUserHandle, targetUserName]);

    const outgoingRequestEntry = useMemo(() => {
        if (isOwnProfile) return null;
        return (
            outgoingRequestsList.find((r) => {
                if (targetUserId && (r.userId === targetUserId || r.addresseeId === targetUserId || r.id === targetUserId)) return true;
                if (r.handle && targetUserHandle && r.handle.replace(/^@/, "").toLowerCase() === targetUserHandle) return true;
                if (r.username && targetUserHandle && r.username.toLowerCase() === targetUserHandle) return true;
                if (r.name && r.name.toLowerCase() === targetUserName) return true;
                return false;
            }) || null
        );
    }, [isOwnProfile, outgoingRequestsList, targetUserId, targetUserHandle, targetUserName]);

    const incomingRequestEntry = useMemo(() => {
        if (isOwnProfile) return null;
        return (
            friendRequestsList.find((r) => {
                if (targetUserId && (r.userId === targetUserId || r.requesterId === targetUserId || r.id === targetUserId)) return true;
                if (r.handle && targetUserHandle && r.handle.replace(/^@/, "").toLowerCase() === targetUserHandle) return true;
                if (r.username && targetUserHandle && r.username.toLowerCase() === targetUserHandle) return true;
                if (r.name && r.name.toLowerCase() === targetUserName) return true;
                return false;
            }) || null
        );
    }, [isOwnProfile, friendRequestsList, targetUserId, targetUserHandle, targetUserName]);

    const blockedEntry = useMemo(() => {
        if (isOwnProfile) return null;
        return (
            blockedUsersList.find((b) => {
                if (targetUserId && (b.userId === targetUserId || b.id === targetUserId)) return true;
                if (b.handle && targetUserHandle && b.handle.replace(/^@/, "").toLowerCase() === targetUserHandle) return true;
                if (b.name && b.name.toLowerCase() === targetUserName) return true;
                return false;
            }) || null
        );
    }, [isOwnProfile, blockedUsersList, targetUserId, targetUserHandle, targetUserName]);

    const [localPendingSentTarget, setLocalPendingSentTarget] = useState<string | null>(null);
    const localPendingSent = Boolean(targetUserId && localPendingSentTarget === targetUserId);
    const setLocalPendingSent = (sent: boolean) => {
        setLocalPendingSentTarget(sent && targetUserId ? targetUserId : null);
    };

    const isFriendActionLoading =
        sendFriendRequestMutation.isPending ||
        acceptFriendRequestMutation.isPending ||
        cancelFriendRequestMutation.isPending ||
        unfriendMutation.isPending ||
        blockUserMutation.isPending ||
        unblockUserMutation.isPending;

    const getErrorMessage = (err: unknown) =>
        err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string"
            ? (err as { message: string }).message
            : undefined;

    const handleAddFriend = async (friendTarget?: FriendEntry | string) => {
        const rawTarget =
            typeof friendTarget === "object"
                ? friendTarget.userId || friendTarget.id
                : targetUserId || (typeof friendTarget === "string" ? friendTarget : "");
        const targetId = isUuid(rawTarget) ? rawTarget : "";
        if (!targetId) return;
        const isViewingTarget = !friendTarget;
        if (isViewingTarget) setLocalPendingSent(true);
        try {
            await sendFriendRequestMutation.mutateAsync({ addresseeId: targetId });
            triggerToast();
        } catch (e) {
            if (isViewingTarget) setLocalPendingSent(false);
            triggerToast(false, getErrorMessage(e));
        }
    };

    const handleUnfriend = async (friendTarget?: FriendEntry | string) => {
        let rawFriendshipId =
            typeof friendTarget === "object" ? friendTarget.friendshipId || friendTarget.id : undefined;
        if (!rawFriendshipId && currentFriendEntry) {
            rawFriendshipId = currentFriendEntry.friendshipId || currentFriendEntry.id;
        }
        if (!rawFriendshipId && typeof friendTarget === "string") {
            rawFriendshipId = friendTarget;
        }
        const friendshipId = isUuid(rawFriendshipId) ? rawFriendshipId : "";
        if (!friendshipId) return;
        try {
            await unfriendMutation.mutateAsync(friendshipId);
            triggerToast();
        } catch (e) {
            triggerToast(false, getErrorMessage(e));
        }
    };

    const handleAcceptRequest = async (req?: FriendRequest) => {
        const reqId = req?.id || incomingRequestEntry?.id;
        if (!reqId || !isUuid(reqId)) return;
        try {
            await acceptFriendRequestMutation.mutateAsync(reqId);
            triggerToast();
        } catch (e) {
            triggerToast(false, getErrorMessage(e));
        }
    };

    const handleDeclineRequest = async (id?: string) => {
        const reqId = id || incomingRequestEntry?.id;
        if (!reqId || !isUuid(reqId)) return;
        try {
            await cancelFriendRequestMutation.mutateAsync(reqId);
            triggerToast();
        } catch (e) {
            triggerToast(false, getErrorMessage(e));
        }
    };

    const handleCancelOutgoingRequest = async (id?: string) => {
        const reqId = id || outgoingRequestEntry?.id;
        setLocalPendingSent(false);
        if (!reqId || !isUuid(reqId)) return;
        try {
            await cancelFriendRequestMutation.mutateAsync(reqId);
            triggerToast();
        } catch (e) {
            triggerToast(false, getErrorMessage(e));
        }
    };

    const handleBlockFriend = async (userTarget?: FriendEntry | string) => {
        const rawBlock =
            typeof userTarget === "object"
                ? userTarget.userId || userTarget.id
                : targetUserId || (typeof userTarget === "string" ? userTarget : "");
        const blockId = isUuid(rawBlock) ? rawBlock : "";
        if (!blockId) return;
        try {
            await blockUserMutation.mutateAsync(blockId);
            triggerToast();
        } catch (e) {
            triggerToast(false, getErrorMessage(e));
        }
    };

    const handleUnblockUser = async (userTarget?: FriendEntry | string) => {
        const rawUnblock =
            typeof userTarget === "object"
                ? userTarget.friendshipId || userTarget.id
                : blockedEntry?.friendshipId || blockedEntry?.id || (typeof userTarget === "string" ? userTarget : "");
        const unblockId = isUuid(rawUnblock) ? rawUnblock : "";
        if (!unblockId) return;
        try {
            await unblockUserMutation.mutateAsync(unblockId);
            triggerToast();
        } catch (e) {
            triggerToast(false, getErrorMessage(e));
        }
    };

    return {
        friendsList,
        friendRequestsList,
        outgoingRequestsList,
        blockedUsersList,
        isFriendsLoading,
        isIncomingLoading,
        isOutgoingLoading,
        isBlockedLoading,
        isFriend: !!currentFriendEntry,
        isPendingOutgoing: !!outgoingRequestEntry || localPendingSent,
        isPendingIncoming: !!incomingRequestEntry,
        isBlocked: !!blockedEntry,
        isFriendActionLoading,
        handleAddFriend,
        handleUnfriend,
        handleAcceptRequest,
        handleDeclineRequest,
        handleCancelOutgoingRequest,
        handleBlockFriend,
        handleUnblockUser,
    };
}
