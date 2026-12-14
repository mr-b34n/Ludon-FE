import { create } from "zustand";
import { translate } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { type CommunitiesState, type CommunityData } from "../types";
import { INITIAL_COMMUNITIES } from "../constants";
import {
    communitiesApi,
    communityMembersApi,
    mapCommunityDtoToCommunityData,
    extractCommunityList,
    isGenericTestCommunity,
    type CreateCommunityDto,
    type GetCommunitiesParams,
} from "@/shared/api";

export * from "../types";

const pendingJoinRequests = new Map<string, Promise<boolean>>();

type ExtendedCommunitiesState = CommunitiesState & {
    pendingCommunityIds: string[];
};

export const useCommunitiesStore = create<ExtendedCommunitiesState>((set, get) => ({
    communities: INITIAL_COMMUNITIES.filter((c) => !isGenericTestCommunity(c)),
    joinedCommunityIds: INITIAL_COMMUNITIES.filter((c) => c.joined && !isGenericTestCommunity(c)).map((c) => String(c.id)),
    pendingCommunityIds: [],
    isLoading: false,
    error: null,

    syncJoinedCommunities: (items: unknown) => {
        const list = extractCommunityList(items);
        const joinedIds = new Set<string>();
        const mappedJoined: CommunityData[] = list.map((item) => {
            const base = mapCommunityDtoToCommunityData(item);
            joinedIds.add(String(base.id));
            return {
                ...base,
                joined: true,
            };
        });

        set((state) => {
            const existingMap = new Map(state.communities.map((c) => [String(c.id), c]));
            mappedJoined.forEach((item) => {
                const prev = existingMap.get(String(item.id));
                existingMap.set(String(item.id), {
                    ...prev,
                    ...item,
                    joined: true,
                });
            });

            const mergedList = Array.from(existingMap.values()).map((c) => {
                const isJoined = joinedIds.has(String(c.id)) || (c.slug ? joinedIds.has(String(c.slug).toLowerCase()) : false);
                return {
                    ...c,
                    joined: isJoined,
                };
            });

            return {
                communities: mergedList,
                joinedCommunityIds: Array.from(joinedIds),
            };
        });
    },

    mergeCommunities: (items: unknown, isJoinedList = false) => {
        const list = extractCommunityList(items);
        if (!Array.isArray(list) || list.length === 0) return;

        set((state) => {
            const joinedSet = new Set(state.joinedCommunityIds);
            if (isJoinedList) {
                list.forEach((item) => joinedSet.add(String(item.id)));
            }

            const existingMap = new Map(state.communities.map((c) => [String(c.id), c]));

            list.forEach((item) => {
                if (isGenericTestCommunity(item)) return;
                const base = mapCommunityDtoToCommunityData(item);
                if (isGenericTestCommunity(base)) return;
                const prev = existingMap.get(String(base.id));
                const isJoined =
                    isJoinedList ||
                    joinedSet.has(String(base.id)) ||
                    item.joined === true ||
                    item.isJoined === true ||
                    (prev?.joined ?? false);

                if (isJoined) {
                    joinedSet.add(String(base.id));
                }

                existingMap.set(String(base.id), {
                    ...prev,
                    ...base,
                    joined: isJoined,
                });
            });

            return {
                communities: Array.from(existingMap.values()),
                joinedCommunityIds: Array.from(joinedSet),
                isLoading: false,
            };
        });
    },

    fetchCommunities: async (params?: GetCommunitiesParams) => {
        set({ isLoading: true, error: null });
        try {
            const res = await communitiesApi.getAll(params || { limit: 9 });
            get().mergeCommunities(res, params?.type === "joined");
            set({ isLoading: false });
        } catch (err: unknown) {
            const errorMsg = err instanceof Error ? err.message : translate("community.loadError");
            set({ error: errorMsg, isLoading: false });
        }
    },

    toggleJoin: async (id) => {
        const strId = String(id).toLowerCase();
        const existingPending = pendingJoinRequests.get(strId);
        if (existingPending) {
            return existingPending;
        }

        const prevCommunities = get().communities;
        const prevJoinedCommunityIds = get().joinedCommunityIds;
        const prevPendingCommunityIds = get().pendingCommunityIds;
        const targetComm = prevCommunities.find(
            (c) => String(c.id).toLowerCase() === strId || (c.slug && c.slug.toLowerCase() === strId)
        );
        const targetIdLower = (targetComm ? String(targetComm.id) : String(id)).toLowerCase();
        const pendingByTargetId = pendingJoinRequests.get(targetIdLower);
        if (pendingByTargetId) {
            return pendingByTargetId;
        }

        const isCurrentlyJoined = targetComm
            ? Boolean(targetComm.joined)
            : prevJoinedCommunityIds.some((jId) => String(jId).toLowerCase() === strId || String(jId).toLowerCase() === targetIdLower);
        const willBeJoined = !isCurrentlyJoined;
        const commSlug = targetComm?.slug ? String(targetComm.slug).toLowerCase() : undefined;
        const privacyLower = targetComm?.privacy?.toLowerCase();
        const isPrivateCommunity = privacyLower === "private" || privacyLower === "invite_only";

        const runToggle = async (): Promise<boolean> => {
            if (willBeJoined && isPrivateCommunity) {
                // Private community: do NOT optimistically mark joined or increment membersCount; set pending state instead
                set((state) => {
                    const nextPending = new Set(state.pendingCommunityIds.map((s) => String(s).toLowerCase()));
                    nextPending.add(strId);
                    nextPending.add(targetIdLower);
                    if (commSlug) nextPending.add(commSlug);
                    return {
                        pendingCommunityIds: Array.from(nextPending),
                    };
                });
            } else {
                set((state) => {
                    const nextJoinedSet = new Set(state.joinedCommunityIds.map((s) => String(s).toLowerCase()));
                    const nextPendingSet = new Set(state.pendingCommunityIds.map((s) => String(s).toLowerCase()));
                    if (willBeJoined) {
                        nextJoinedSet.add(strId);
                        nextJoinedSet.add(targetIdLower);
                        if (commSlug) nextJoinedSet.add(commSlug);
                    } else {
                        nextJoinedSet.delete(strId);
                        nextJoinedSet.delete(targetIdLower);
                        if (commSlug) nextJoinedSet.delete(commSlug);
                    }
                    nextPendingSet.delete(strId);
                    nextPendingSet.delete(targetIdLower);
                    if (commSlug) nextPendingSet.delete(commSlug);

                    const updatedCommunities = state.communities.map((c) => {
                        const isMatch =
                            String(c.id).toLowerCase() === strId ||
                            (c.slug && c.slug.toLowerCase() === strId) ||
                            String(c.id).toLowerCase() === targetIdLower;
                        if (isMatch) {
                            const currentMembers = c.members ?? c.membersCount ?? 1;
                            const nextMembers = willBeJoined ? currentMembers + 1 : Math.max(0, currentMembers - 1);
                            return {
                                ...c,
                                joined: willBeJoined,
                                members: nextMembers,
                                membersCount: nextMembers,
                            };
                        }
                        return c;
                    });

                    return {
                        communities: updatedCommunities,
                        joinedCommunityIds: Array.from(nextJoinedSet),
                        pendingCommunityIds: Array.from(nextPendingSet),
                    };
                });
            }

            // Trigger backend join/leave API and rollback optimistic state on failure
            const apiTargetId = targetComm?.id || id;
            if (!apiTargetId) return true;

            try {
                if (willBeJoined) {
                    const res = (await communityMembersApi.join(String(apiTargetId))) as { status?: string } | undefined;
                    if (res?.status === "pending" && !isPrivateCommunity) {
                        const nextPending = new Set(prevPendingCommunityIds.map((s) => String(s).toLowerCase()));
                        nextPending.add(strId);
                        nextPending.add(targetIdLower);
                        if (commSlug) nextPending.add(commSlug);
                        set({
                            communities: prevCommunities,
                            joinedCommunityIds: prevJoinedCommunityIds,
                            pendingCommunityIds: Array.from(nextPending),
                        });
                    }
                } else {
                    await communityMembersApi.leave(String(apiTargetId));
                }
                return true;
            } catch (err: unknown) {
                set({
                    communities: prevCommunities,
                    joinedCommunityIds: prevJoinedCommunityIds,
                    pendingCommunityIds: prevPendingCommunityIds,
                });
                const message = err instanceof Error && err.message ? err.message : translate("community.loadError");
                toast.error(message);
                return false;
            } finally {
                pendingJoinRequests.delete(strId);
                pendingJoinRequests.delete(targetIdLower);
            }
        };

        const promise = runToggle();
        pendingJoinRequests.set(strId, promise);
        pendingJoinRequests.set(targetIdLower, promise);
        return promise;
    },

    toggleJoinCommunity: (id) => get().toggleJoin(id),

    getCommunityById: (id) => get().communities.find((c) => String(c.id) === String(id)),

    addCommunity: (community) =>
        set((state) => ({ communities: [community, ...state.communities] })),

    createCommunity: async (dto: CreateCommunityDto) => {
        try {
            const res = await communitiesApi.create(dto);
            if (res && res.id) {
                const newComm: CommunityData = {
                    ...mapCommunityDtoToCommunityData(res),
                    joined: true,
                };
                set((state) => ({ communities: [newComm, ...state.communities] }));
                return newComm;
            }
        } catch {
            // Local fallback handled by caller
        }
        return null;
    },

    updateCommunity: (id, data) => {
        set((state) => ({
            communities: state.communities.map((c) =>
                String(c.id) === String(id) ? { ...c, ...data } : c
            ),
        }));
        // Fire and forget backend update if not local-only id
        if (typeof id === "string" && !id.startsWith("comm_")) {
            void communitiesApi.update(id, {
                name: data.name,
                logo: data.logo,
                backdrop: data.backdrop,
                description: data.description,
                tags: data.tags,
            }).catch(() => {
                // Keep local changes
            });
        }
    },

    deleteCommunity: (id) => {
        set((state) => ({
            communities: state.communities.filter((c) => String(c.id) !== String(id)),
        }));
        if (typeof id === "string" && !id.startsWith("comm_")) {
            void communitiesApi.delete(id).catch(() => {
                // Keep local state
            });
        }
    },
}));

if (typeof window !== "undefined") {
    const handleAuthCleared = () => {
        useCommunitiesStore.setState({
            communities: INITIAL_COMMUNITIES.filter((c) => !isGenericTestCommunity(c)),
            joinedCommunityIds: INITIAL_COMMUNITIES.filter((c) => c.joined && !isGenericTestCommunity(c)).map((c) => String(c.id)),
            pendingCommunityIds: [],
            isLoading: false,
            error: null,
        });
    };
    window.addEventListener("ludon:auth-cleared", handleAuthCleared);
    window.addEventListener("indieg:auth-cleared", handleAuthCleared);
}
