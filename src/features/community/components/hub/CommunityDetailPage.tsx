import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { GameController as Gamepad2, ArrowLeft } from '@phosphor-icons/react';
import { useCommunitiesStore } from '@/features/community';
import { useGameStore } from '@/features/game';
import { useTranslation } from '@/shared/hooks/useTranslate';
import { useAuthStore } from '@/features/auth';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { TabBar, ErrorState, Skeleton } from '@/shared/components/ui';
import { PostSkeleton } from '@/features/post';
import { toast } from '@/shared/store/useToastStore';
import { useQueryClient } from '@tanstack/react-query';
import {
    useCommunitiesQuery,
    useCommunityDetailQuery,
    useInfinitePostsQuery,
    useProfilesListQuery,
    useCommunityMemberMeQuery,
    useCommunityMembersQuery,
    usePendingMembersQuery,
    useReportsQuery,
    QUERY_KEYS,
} from '@/shared/api/useQueries';
import {
    communityMembersApi,
    mapCommunityDtoToCommunityData,
    extractPostList,
    extractMemberList,
    extractReportList,
    type UserProfileDto,
    type CommunityMemberDto,
} from '@/shared/api';
import { DEFAULT_BG, DEFAULT_GAME_LOGO } from '@/shared/constants/images';
import { FEATURE_FLAGS } from '@/shared/config/featureFlags';
import type { CommunityData } from '@/features/community/types';

import { CommunityHubSidebar } from '@/features/community/components/hub/CommunityHubSidebar';
import { CommunityHubHeader } from '@/features/community/components/hub/CommunityHubHeader';
import type { CommunityFeedPost } from '@/features/community/components/hub/CommunityHubFeed';
import type { MediaItem } from '@/features/community/components/hub/CommunityHubMediaView';
import {
    CommunityHubRightRail,
    type ContributorItem,
    type UpcomingEventTimelineItem,
} from '@/features/community/components/hub/CommunityHubRightRail';
import type { PinnedThreadItem } from '@/features/community/components/hub/CommunityHubPinned';
import { usePostsStore } from '@/features/post';
import { mapPostDtoToCommunityFeedPost } from './communityMappers';
import { CommunityTopBar } from './CommunityTopBar';
import { CommunityViewContent } from './CommunityViewContent';

export function CommunityDetailPage() {
    let communityId = "";
    try {
        const params = useParams({ strict: false });
        if (params && params.communityId) {
            communityId = params.communityId;
        }
    } catch {
        communityId = "";
    }

    const navigate = useNavigate();
    const { t } = useTranslation();

    const user = useAuthStore((state) => state.user);
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const queryClient = useQueryClient();
    const communities = useCommunitiesStore((state) => state.communities);
    const mergeCommunities = useCommunitiesStore((state) => state.mergeCommunities);
    const joinedCommunityIds = useCommunitiesStore((state) => state.joinedCommunityIds);
    const toggleJoin = useCommunitiesStore((state) => state.toggleJoin);

    // Ensure switcher has communities on direct URL entry / page reload
    const { data: switcherCommunitiesData } = useCommunitiesQuery(
        { limit: 20 },
        { enabled: communities.length === 0 }
    );
    useEffect(() => {
        if (switcherCommunitiesData) {
            mergeCommunities(switcherCommunitiesData, false);
        }
    }, [switcherCommunitiesData, mergeCommunities]);

    // TanStack Query for Community Detail & Posts & Profiles
    const {
        data: communityDto,
        isLoading: isCommunityLoading,
        isError: isCommunityError,
        refetch: refetchCommunity,
    } = useCommunityDetailQuery(communityId);
    const resolvedCommunityQueryId = communityDto?.id || communityId;
    const {
        data: infinitePostsData,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useInfinitePostsQuery(
        resolvedCommunityQueryId ? { communityId: String(resolvedCommunityQueryId) } : undefined,
        { enabled: Boolean(resolvedCommunityQueryId && (communityDto || communities.some((c) => String(c.id).toLowerCase() === communityId.toLowerCase() || (c.slug && c.slug.toLowerCase() === communityId.toLowerCase())))) }
    );
    const { data: profilesData } = useProfilesListQuery({ limit: 6 });

    const storePosts = usePostsStore((state) => state.posts);

    // Resolve active community (prefer fresh detail DTO over list cache)
    const community: CommunityData | null = useMemo(() => {
        const target = (communityId || "").toLowerCase();
        const found = communities.find(
            (c) =>
                c.id.toString().toLowerCase() === target ||
                (c.slug && c.slug.toLowerCase() === target) ||
                (c.gameSlug && c.gameSlug.toLowerCase() === target)
        );
        if (communityDto) {
            const mapped = mapCommunityDtoToCommunityData(communityDto);
            return found ? { ...found, ...mapped } : mapped;
        }
        return found || null;
    }, [communityId, communities, communityDto]);

    useDocumentTitle(community?.name);

    // Resolve associated Game on Ludon for this community
    const getGameBySlug = useGameStore((state) => state.getGameBySlug);
    const resolvedGameSlug = useMemo(() => {
        if (!community) return undefined;
        if (community.gameSlug) return community.gameSlug;
        if (typeof community.game === "object" && community.game?.slug) return community.game.slug;
        const target = String(community.id || communityId || "").toLowerCase();
        if (target.includes("cs2")) return "counter-strike-2";
        if (target.includes("elden")) return "elden-ring";
        if (target.includes("wukong")) return "black-myth-wukong";
        if (target.includes("cyberpunk")) return "cyberpunk-2077";
        if (target.includes("raft") || target.includes("indie")) return "raft";
        if (target.includes("wilds") || target.includes("monster")) return "monster-hunter-wilds";
        if (target.includes("valorant")) return "valorant";
        if (target.includes("minecraft")) return "minecraft";
        if (target.includes("genshin")) return "genshin-impact";
        if (target.includes("red-dead") || target.includes("rdr2")) return "red-dead-redemption-2";
        if (target.includes("apex")) return "apex-legends";
        return undefined;
    }, [community, communityId]);

    const gameData = useMemo(() => {
        if (!resolvedGameSlug) return undefined;
        return getGameBySlug(resolvedGameSlug);
    }, [resolvedGameSlug, getGameBySlug]);

    // Active Navigation: home, discussions, guides, media, events, members, leaderboard, wiki, links, rules, about, manage-*
    const searchParams = useSearch({ strict: false }) as { nav?: string } | undefined;
    const searchNav = searchParams?.nav;
    const [navOverride, setNavOverride] = useState<string | null>(null);
    const [prevSearchNav, setPrevSearchNav] = useState(searchNav);

    if (prevSearchNav !== searchNav) {
        setPrevSearchNav(searchNav);
        setNavOverride(null);
    }

    const rawActiveNav = navOverride || searchNav || "home";
    const activeNav = !FEATURE_FLAGS.communityEvents && rawActiveNav === "events" ? "home" : rawActiveNav;
    const setActiveNav = (nav: string) => {
        if (!FEATURE_FLAGS.communityEvents && nav === "events") {
            setNavOverride("home");
            return;
        }
        setNavOverride(nav);
    };
    const [activeFilter, setActiveFilter] = useState("all");
    const [sortMode, setSortMode] = useState<"hot" | "new" | "unanswered" | "top">("hot");
    const [searchQuery, setSearchQuery] = useState("");
    const [showCommunitySwitcher, setShowCommunitySwitcher] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [isJoiningAction, setIsJoiningAction] = useState(false);
    const communitySwitcherRef = useRef<HTMLDivElement>(null);

    // Reset transient filters/search/nav override when switching between communities
    const [prevCommunityId, setPrevCommunityId] = useState(communityId);
    if (prevCommunityId !== communityId) {
        setPrevCommunityId(communityId);
        setActiveFilter("all");
        setSortMode("hot");
        setSearchQuery("");
        setNavOverride(null);
        setShowCommunitySwitcher(false);
    }

    // Lock background scroll when switcher is open, and prevent scroll chaining when hovering/scrolling dropdown
    useEffect(() => {
        if (!showCommunitySwitcher) return;

        const handleWheel = (e: WheelEvent) => {
            const dropdown = communitySwitcherRef.current;
            if (dropdown && dropdown.contains(e.target as Node)) {
                // User is scrolling inside the switcher dropdown:
                // Allow internal scrolling, but stop scroll chaining when hitting boundaries
                const isUp = e.deltaY < 0;
                const isDown = e.deltaY > 0;
                const atTop = dropdown.scrollTop <= 0;
                const atBottom = dropdown.scrollTop + dropdown.clientHeight >= dropdown.scrollHeight - 1;

                if ((isUp && atTop) || (isDown && atBottom)) {
                    e.preventDefault();
                }
                return;
            }

            // Mouse is outside the switcher dropdown (e.g. over backdrop): completely prevent background scroll
            e.preventDefault();
        };

        const handleTouchMove = (e: TouchEvent) => {
            const dropdown = communitySwitcherRef.current;
            if (dropdown && dropdown.contains(e.target as Node)) {
                return;
            }
            e.preventDefault();
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setShowCommunitySwitcher(false);
            }
        };

        window.addEventListener("wheel", handleWheel, { passive: false });
        window.addEventListener("touchmove", handleTouchMove, { passive: false });
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            window.removeEventListener("wheel", handleWheel);
            window.removeEventListener("touchmove", handleTouchMove);
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [showCommunitySwitcher]);

    const safeCommunityId = community?.id ? String(community.id) : "";

    // Fetch current user membership in community (GET /communities/{id}/members/me)
    const { data: meMembershipData } = useCommunityMemberMeQuery(safeCommunityId, {
        enabled: Boolean(safeCommunityId) && Boolean(user),
    });

    // Fetch real list of community members (GET /communities/{id}/members)
    const { data: membersQueryData } = useCommunityMembersQuery(safeCommunityId);

    // Parse meMembership
    const meMembership = useMemo(() => {
        if (!meMembershipData) return null;
        const raw = meMembershipData as unknown as Record<string, unknown>;
        const obj = (raw.data && typeof raw.data === "object" && !Array.isArray(raw.data)
            ? raw.data
            : Array.isArray(raw.data) && raw.data[0]
            ? raw.data[0]
            : raw) as Record<string, unknown>;
        return obj;
    }, [meMembershipData]);

    const isPlatformAdmin = user?.role === "admin";
    const isPlatformMod = user?.role === "moderator";

    // Derived Community Role State based on /members/me response or platform admin/mod status
    const userRole = useMemo<"owner" | "moderator" | "member">(() => {
        if (isPlatformAdmin) return "owner";
        const roleLower = String(meMembership?.role || "").toLowerCase();
        if (roleLower === "owner" || roleLower === "admin") return "owner";
        if (roleLower === "moderator" || roleLower === "mod" || isPlatformMod) return "moderator";
        return "member";
    }, [isPlatformAdmin, isPlatformMod, meMembership]);

    const isStaff = isPlatformAdmin || isPlatformMod || userRole === "owner" || userRole === "moderator";

    // Fetch pending members for staff (GET /communities/{id}/members/pending)
    const { data: pendingMembersQueryData } = usePendingMembersQuery(safeCommunityId, undefined, { enabled: isStaff && Boolean(safeCommunityId) });

    // Fetch reports for staff (GET /reports?communityId=...)
    const { data: reportsQueryData } = useReportsQuery(
        { communityId: safeCommunityId },
        { enabled: isStaff && Boolean(safeCommunityId) }
    );

    const pendingCount = useMemo(() => {
        if (!isStaff) return 0;
        return extractMemberList(pendingMembersQueryData).length;
    }, [isStaff, pendingMembersQueryData]);

    const reportsCount = useMemo(() => {
        if (!isStaff) return 0;
        const list = extractReportList(reportsQueryData);
        return list.filter(
            (r) =>
                r.status === "pending" &&
                (!r.communityId || String(r.communityId) === safeCommunityId)
        ).length;
    }, [isStaff, reportsQueryData, safeCommunityId]);

    const membershipStatus = meMembership ? String(meMembership.status || "active").toLowerCase() : "";
    const isPendingJoin = Boolean(user && meMembership && membershipStatus === "pending");

    // Derived Joined State based on /members/me response or local store
    const isUserJoined = useMemo(() => {
        if (isPendingJoin) return false;
        if (user && meMembership && (meMembership.role || meMembership.userId || meMembership.communityId || meMembership.status)) {
            return membershipStatus === "active";
        }
        const commIdStr = String(community?.id || communityId);
        if (joinedCommunityIds.some((jid) => String(jid).toLowerCase() === commIdStr.toLowerCase() || String(jid).toLowerCase() === String(communityId).toLowerCase())) {
            return true;
        }
        if (community?.joined) {
            return true;
        }
        return false;
    }, [isPendingJoin, user, meMembership, membershipStatus, community?.joined, community?.id, communityId, joinedCommunityIds]);

    // Process real community members list (sorted: Admin/Moderator first, then Member)
    const realMembersList = useMemo(() => {
        const rawMembers: CommunityMemberDto[] = extractMemberList(membersQueryData);
        if (!rawMembers.length) return [];

        const rawProfiles = Array.isArray(profilesData)
            ? (profilesData as UserProfileDto[])
            : ((profilesData as unknown as { items?: UserProfileDto[]; data?: UserProfileDto[] } | undefined)?.items ||
              (profilesData as unknown as { data?: UserProfileDto[] } | undefined)?.data ||
              []);
        const profilesMap = new Map<string, UserProfileDto>();
        rawProfiles.forEach((p) => {
            if (p.id) profilesMap.set(p.id, p);
        });

        const mapped = rawMembers.map((m, idx) => {
            const profile = profilesMap.get(m.userId);
            const roleLower = String(m.role || "").toLowerCase();
            let roleCategory: "admin" | "moderator" | "member" = "member";
            let rolePriority = 3;

            if (roleLower === "owner" || roleLower === "admin") {
                roleCategory = "admin";
                rolePriority = 1;
            } else if (roleLower === "moderator" || roleLower === "mod") {
                roleCategory = "moderator";
                rolePriority = 2;
            }

            const name =
                m.user?.displayName ||
                m.user?.name ||
                m.user?.username ||
                profile?.displayName ||
                profile?.username ||
                (m.userId ? t("hub.memberWithId", { id: m.userId.slice(0, 6) }) : t("hub.memberNumber", { num: idx + 1 }));

            const handleRaw =
                m.user?.username ||
                m.user?.name ||
                profile?.username ||
                m.userId ||
                `user_${idx}`;
            const handle = String(handleRaw).startsWith("@") ? String(handleRaw) : `@${handleRaw}`;

            const avatar =
                m.user?.avatar ||
                m.user?.avatarUrl ||
                profile?.avatarUrl ||
                "";

            return {
                id: m.userId || `m-${idx}`,
                name: String(name),
                handle,
                avatar,
                role: roleCategory,
                rolePriority,
                points: typeof (m as unknown as Record<string, unknown>).points === "number" ? ((m as unknown as Record<string, unknown>).points as number) : 0,
            };
        });

        return mapped.sort((a, b) => a.rolePriority - b.rolePriority);
    }, [membersQueryData, profilesData, t]);

    // Contributors (Member avatars in Right Rail) - Admin/Moderators first, then Members
    const contributorsData: ContributorItem[] = useMemo(() => {
        if (realMembersList.length > 0) {
            return realMembersList.map((m) => ({
                id: m.id,
                name: m.name,
                handle: m.handle,
                avatar: m.avatar,
                points: m.points,
            }));
        }
        if (!profilesData) {
            return [];
        }
        const rawList = Array.isArray(profilesData)
            ? (profilesData as UserProfileDto[])
            : (profilesData as { items?: UserProfileDto[]; data?: UserProfileDto[] })?.items ||
              (profilesData as { data?: UserProfileDto[] })?.data ||
              [];
        return rawList.slice(0, 5).map((p, idx) => ({
            id: p.id || `c-${idx}`,
            name: p.displayName || p.username || t("hub.memberFallback"),
            handle: `@${p.username || "member"}`,
            avatar: p.avatarUrl || "",
            points: typeof (p as unknown as Record<string, unknown>).points === "number" ? ((p as unknown as Record<string, unknown>).points as number) : 0,
        }));
    }, [realMembersList, profilesData, t]);

    const displayMembersCount = community?.membersCount ?? community?.members ?? (realMembersList.length || 1);
    const modsCount = useMemo(() => {
        if (realMembersList.length > 0) {
            return realMembersList.filter((m) => m.role === "admin" || m.role === "moderator").length || 1;
        }
        return 1;
    }, [realMembersList]);

    // API + Local posts
    const allFeedPosts = useMemo<CommunityFeedPost[]>(() => {
        const rawList = (infinitePostsData?.pages || []).flatMap((page) => extractPostList(page));
        const mappedRemote = rawList.map(mapPostDtoToCommunityFeedPost);

        const mappedStorePosts: CommunityFeedPost[] = storePosts
            .filter((p) => String(p.communityId) === safeCommunityId || String(p.communityId) === String(communityId))
            .map((p) => ({
                id: String(p.id),
                type: "discussion",
                title: p.title || t("hub.postFallbackTitle"),
                content: p.content || "",
                authorName: typeof p.author === "string" ? p.author : (p.author?.name || p.author?.username || t("hub.memberFallback")),
                authorHandle: typeof p.author === "string" ? `@${p.author}` : (p.author?.username ? `@${p.author.username}` : "@member"),
                authorAvatar: p.authorAvatar || (typeof p.author !== "string" ? p.author?.avatarUrl || p.author?.avatar : "") || "",
                authorRank: t("hub.memberFallback"),
                isPinned: !!p.pinned,
                createdAt: p.timeAgo || t("hub.justNow"),
                createdAtMs: p.timestamp ? new Date(p.timestamp).getTime() : Date.now(),
                repliesCount: p.commentsCount ?? p.comments ?? 0,
                viewsCount: 1,
                likesCount: p.likes ?? p.upvotes ?? 0,
                upvotes: p.upvotes ?? p.likes ?? 0,
                downvotes: p.downvotes ?? 0,
                score: p.score ?? (p.likes ?? 0),
                repostsCount: 0,
                isLiked: p.currentUserVoteType === 1,
                currentUserVoteType: p.currentUserVoteType ?? 0,
                images: p.images,
                tags: p.tags || [],
                isSpoiler: p.isSpoiler,
                isNsfw: p.isNsfw,
            }));

        const merged = [...mappedStorePosts];
        mappedRemote.forEach((rem) => {
            if (!merged.some((p) => p.id === rem.id)) {
                merged.push(rem);
            }
        });
        return merged;
    }, [infinitePostsData?.pages, storePosts, safeCommunityId, communityId, t]);

    // Dedicated Pinned Posts Tab data
    const pinnedFeedPosts = useMemo(() => {
        return allFeedPosts.filter((p) => p.isPinned);
    }, [allFeedPosts]);

    const pinnedThreadsData: PinnedThreadItem[] = useMemo(() => {
        return pinnedFeedPosts.map((p) => ({
            id: p.id,
            title: p.title,
            authorHandle: p.authorHandle || p.authorName,
            authorName: p.authorName,
            repliesCount: p.repliesCount ?? 0,
            likesCount: p.likesCount ?? 0,
            upvotes: p.upvotes ?? p.likesCount ?? 0,
            date: p.createdAt,
        }));
    }, [pinnedFeedPosts]);

    // Upcoming Events extracted from real posts
    const upcomingEventsData: UpcomingEventTimelineItem[] = useMemo(() => {
        if (!FEATURE_FLAGS.communityEvents) return [];
        const eventPosts = allFeedPosts.filter((p) => p.type === "event");
        return eventPosts.map((ep, idx) => ({
            id: ep.id || `ev-${idx}`,
            title: ep.title,
            dateMonth: ep.createdAt || t("hub.communityhubeventsview_15"),
            time: "20:00 GMT+7",
            attendees: ep.likesCount + 1,
        }));
    }, [allFeedPosts, t]);

    // Media Items for Media Gallery extracted from real posts
    const mediaGalleryData: MediaItem[] = useMemo(() => {
        const list: MediaItem[] = [];
        allFeedPosts.forEach((post) => {
            if (post.images && post.images.length > 0) {
                post.images.forEach((img, idx) => {
                    list.push({
                        id: `${post.id}-img-${idx}`,
                        postId: post.id,
                        title: post.title || t("hub.mediaItemFallback"),
                        imageUrl: img,
                        authorName: post.authorName,
                        authorHandle: post.authorHandle,
                        likesCount: post.likesCount,
                        repliesCount: post.repliesCount,
                    });
                });
            }
        });
        return list;
    }, [allFeedPosts, t]);

    // Handle post filtering & sorting
    const filteredFeedPosts = useMemo(() => {
        let result = [...allFeedPosts];

        // Nav-level filtering if navigating via sidebar
        if (activeNav === "discussions") {
            result = result.filter((p) => p.type === "discussion" || p.type === "question");
        } else if (activeNav === "guides") {
            result = result.filter((p) => p.type === "guide");
        } else if (activeNav === "media") {
            result = result.filter((p) => p.type === "showcase" || (p.images && p.images.length > 0));
        } else if (FEATURE_FLAGS.communityEvents && activeNav === "events") {
            result = result.filter((p) => p.type === "event");
        }

        // Sub-filter dropdown filtering (All, Discussion, Question, Guide, Showcase, Poll, Event)
        if (activeFilter !== "all") {
            result = result.filter((p) => p.type === activeFilter);
        }

        // Search Query (trimmed)
        const trimmedSearch = searchQuery.trim().toLowerCase();
        if (trimmedSearch) {
            result = result.filter(
                (p) =>
                    p.title.toLowerCase().includes(trimmedSearch) ||
                    p.authorName.toLowerCase().includes(trimmedSearch) ||
                    (p.content && p.content.toLowerCase().includes(trimmedSearch))
            );
        }

        // Sorting
        if (sortMode === "new") {
            result.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        } else if (sortMode === "top") {
            result.sort((a, b) => b.likesCount - a.likesCount);
        } else if (sortMode === "unanswered") {
            result.sort((a, b) => a.repliesCount - b.repliesCount);
        } else {
            // Hot: combined engagement
            result.sort((a, b) => (b.likesCount * 2 + b.repliesCount * 3) - (a.likesCount * 2 + a.repliesCount * 3));
        }

        return result;
    }, [allFeedPosts, activeNav, activeFilter, searchQuery, sortMode]);

    const handleToggleJoin = async () => {
        if (isJoiningAction || !community) return;
        if (!user) {
            navigate({ to: "/auth" });
            return;
        }
        if (!requireVerifiedEmail(t("community.verifyEmailJoin"))) return;
        const targetId = community.id || communityDto?.id || communityId;
        setIsJoiningAction(true);
        try {
            const ok = await toggleJoin(targetId);
            if (ok) {
                void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityMemberMe(String(targetId)) });
                void queryClient.invalidateQueries({ queryKey: ["communities", String(targetId), "members"] });
                void queryClient.invalidateQueries({ queryKey: ["communities"] });
            } else {
                toast.error(t("community.joinError", { defaultValue: "Không thể cập nhật trạng thái tham gia. Vui lòng thử lại." }));
            }
        } finally {
            setIsJoiningAction(false);
        }
    };

    const handleCancelPending = async () => {
        if (isJoiningAction || !community) return;
        const targetId = community.id || communityDto?.id || communityId;
        setIsJoiningAction(true);
        try {
            await communityMembersApi.cancelJoinRequest(String(targetId));
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.communityMemberMe(String(targetId)) });
            void queryClient.invalidateQueries({ queryKey: ["communities"] });
            toast.success(t("hub.cancelPendingSuccess", { defaultValue: "Đã hủy yêu cầu tham gia." }));
        } catch {
            toast.error(t("hub.cancelPendingFailed", { defaultValue: "Không thể hủy yêu cầu tham gia." }));
        } finally {
            setIsJoiningAction(false);
        }
    };

    const handleNavChange = (navId: string) => {
        setActiveNav(navId);
        setActiveFilter("all");
        navigate({
            to: "/community/$communityId",
            params: { communityId },
            search: { nav: navId === "home" ? undefined : navId },
            replace: true,
        });
    };

    if (!community && isCommunityLoading) {
        return (
            <div className="w-full max-w-7xl mx-auto flex flex-col gap-5 pb-16 animate-fade-in">
                <Skeleton step={0} className="h-9 w-full rounded-lg" />
                <div className="flex flex-col md:flex-row gap-6">
                    <Skeleton step={1} className="hidden md:block w-[220px] h-72 rounded-xl shrink-0" />
                    <div className="flex-1 flex flex-col gap-4">
                        <Skeleton step={0} className="h-56 w-full rounded-2xl" />
                        <Skeleton step={2} className="h-20 w-full rounded-xl" />
                        <PostSkeleton withMedia={false} />
                    </div>
                </div>
            </div>
        );
    }

    if (!community) {
        return (
            <div className="w-full max-w-2xl mx-auto py-16 px-4 flex flex-col items-center justify-center gap-3">
                <ErrorState
                    variant="plain"
                    icon={<Gamepad2 className="w-7 h-7" />}
                    title={t("community.notFoundTitle", { defaultValue: "Không tìm thấy cộng đồng" })}
                    message={t("community.notFoundDesc", { defaultValue: "Cộng đồng này có thể đã bị xóa, đang ở chế độ riêng tư hoặc đường dẫn không hợp lệ." })}
                    onRetry={isCommunityError ? () => void refetchCommunity() : undefined}
                    retryLabel={t("common.retry", { defaultValue: "Thử lại" })}
                    className="py-6"
                />
                <button
                    type="button"
                    onClick={() => navigate({ to: "/community" })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-inner hover:bg-surface-hover text-text text-xs font-semibold cursor-pointer transition-colors"
                >
                    <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
                    <span>{t("community.backToList", { defaultValue: "Về danh sách cộng đồng" })}</span>
                </button>
            </div>
        );
    }

    const isManageView = activeNav.startsWith("manage-");
    const getManageBreadcrumbTitle = (nav: string) => {
        switch (nav) {
            case "manage-overview":
                return t("hub.breadcrumbOverview");
            case "manage-moderation":
                return t("hub.breadcrumbModeration");
            case "manage-reports":
                return t("hub.breadcrumbReports");
            case "manage-members":
                return t("hub.breadcrumbMembers");
            case "manage-rules":
                return t("hub.breadcrumbRules");
            case "manage-settings":
                return t("hub.breadcrumbSettings");
            default:
                return "";
        }
    };

    return (
        <div className="w-full max-w-7xl mx-auto flex flex-col gap-5 font-sans text-text animate-fade-in pb-16">
            {/* 1. TOP BREADCRUMB / SEARCH BAR / ROLE TOGGLE */}
            <CommunityTopBar
                community={community}
                communities={communities}
                isManageView={isManageView}
                manageBreadcrumbTitle={getManageBreadcrumbTitle(activeNav)}
                showCommunitySwitcher={showCommunitySwitcher}
                communitySwitcherRef={communitySwitcherRef}
                resolvedGameSlug={resolvedGameSlug}
                gameName={gameData?.name || community.gameName}
                searchQuery={searchQuery}
                onGoCommunities={() => navigate({ to: "/community" })}
                onSelectCommunity={(id) =>
                    navigate({
                        to: "/community/$communityId",
                        params: { communityId: id },
                    })
                }
                onToggleSwitcher={() => setShowCommunitySwitcher((prev) => !prev)}
                onCloseSwitcher={() => setShowCommunitySwitcher(false)}
                onNavigateNav={handleNavChange}
                onGoGame={(slug) => navigate({ to: `/game/${slug}` })}
                onSearchChange={setSearchQuery}
            />

            {/* 2. RESPONSIVE LAYOUT (Mobile: 1-col with horizontal nav; Pad: 2-col with left sidebar; Desktop: 3-col) */}
            <div className="w-full flex flex-col md:flex-row items-start gap-4 lg:gap-6 min-w-0">
                {/* LEFT COLUMN: Persistent Navigation Sidebar (Hidden on mobile < md, docked on Pad & Desktop) */}
                <div
                    className={`shrink-0 transition-[width] duration-200 self-start sticky top-2 max-h-[calc(100vh-5.5rem)] overflow-y-auto scrollbar-none hidden md:block ${
                        isSidebarCollapsed ? "w-12" : "w-[200px] lg:w-[220px]"
                    }`}
                >
                    <CommunityHubSidebar
                        activeNav={activeNav}
                        onNavChange={handleNavChange}
                        isCollapsed={isSidebarCollapsed}
                        onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                        userRole={userRole}
                        pendingCount={pendingCount}
                        reportsCount={reportsCount}
                        gameSlug={resolvedGameSlug}
                        gameName={gameData?.name || community.gameName}
                    />
                </div>

                {/* CENTER COLUMN: Main Content & Activity Feed */}
                <main className="flex-1 w-full min-w-0 flex flex-col gap-4 sm:gap-6">
                    {/* Compact Community Header (Hidden when inside manage tab) */}
                    {!isManageView && (
                        <CommunityHubHeader
                            communityId={String(community.id)}
                            name={community.name}
                            description={community.description}
                            coverUrl={community.backdrop || community.bannerUrl || community.logo || DEFAULT_BG}
                            iconUrl={community.logo || community.avatarUrl || community.backdrop || community.bannerUrl || DEFAULT_GAME_LOGO}
                            membersCount={displayMembersCount}
                            onlineCount={community.onlineNow ?? 1}
                            isJoined={isUserJoined}
                            isPending={isPendingJoin}
                            isJoining={isJoiningAction}
                            onToggleJoin={handleToggleJoin}
                            onCancelPending={handleCancelPending}
                            isLocked={community.isLocked}
                            announcement={community.announcement}
                            featured={community.featured}
                            userRole={userRole}
                            gameSlug={resolvedGameSlug}
                            gameName={gameData?.name || community.gameName}
                        />
                    )}

                    {/* MOBILE NAVIGATION PILLS (Visible on mobile < md only) */}
                    <div className="md:hidden w-full py-1 -mt-1">
                        <TabBar
                            items={[
                                { id: "home", label: t("hub.navHome") },
                                { id: "pinned", label: t("hub.navPinned") },
                                { id: "media", label: t("hub.navMedia") },
                                ...(FEATURE_FLAGS.communityEvents
                                    ? [{ id: "events", label: t("hub.navEvents") }]
                                    : []),
                                { id: "members", label: t("hub.navMembers") },
                                { id: "links", label: t("hub.navLinks") },
                                { id: "about", label: t("hub.navAbout") },
                                ...(isStaff
                                    ? [{ id: "manage-overview", label: t("hub.navManage") }]
                                    : []),
                            ]}
                            value={isManageView ? "manage-overview" : activeNav}
                            onChange={handleNavChange}
                            ariaLabel={t("hub.sidebarCommunity")}
                            variant="pill"
                            layout="scroll"
                            size="sm"
                        />
                    </div>

                    {/* MOBILE MANAGE SUB-NAVIGATION (Visible on mobile when inside manage views) */}
                    {isStaff && isManageView && (
                        <div className="md:hidden w-full pb-1 -mt-2">
                            <TabBar
                                items={[
                                    { id: "manage-overview", label: t("hub.communitymanageoverview_131") },
                                    { id: "manage-moderation", label: t("hub.communitymanageoverview_132") },
                                    { id: "manage-members", label: t("hub.communitymanageoverview_133") },
                                    { id: "manage-reports", label: t("hub.communitymanageoverview_134") },
                                    { id: "manage-rules", label: t("hub.breadcrumbRules") },
                                    ...(userRole === "owner"
                                        ? [{ id: "manage-settings", label: t("hub.communitymanageoverview_135") }]
                                        : []),
                                ]}
                                value={activeNav}
                                onChange={handleNavChange}
                                ariaLabel={t("hub.sidebarManage", { defaultValue: "Quản lý cộng đồng" })}
                                variant="segmented"
                                layout="scroll"
                                size="sm"
                                className="w-fit"
                            />
                        </div>
                    )}

                    {/* VIEW SWITCHER: Display content according to selected destination */}
                    <div key={activeNav} className="w-full flex flex-col gap-3 animate-fade-in">
                        <CommunityViewContent
                            activeNav={activeNav}
                            community={community}
                            displayMembersCount={displayMembersCount}
                            userRole={userRole}
                            isUserJoined={isUserJoined}
                            resolvedGameSlug={resolvedGameSlug}
                            gameName={gameData?.name || community.gameName}
                            contributorsData={contributorsData}
                            mediaGalleryData={mediaGalleryData}
                            upcomingEventsData={upcomingEventsData}
                            pinnedFeedPosts={pinnedFeedPosts}
                            pinnedThreadsData={pinnedThreadsData}
                            filteredFeedPosts={filteredFeedPosts}
                            activeFilter={activeFilter}
                            sortMode={sortMode}
                            hasNextPage={Boolean(hasNextPage)}
                            isFetchingNextPage={isFetchingNextPage}
                            onNavigateNav={handleNavChange}
                            onFilterChange={setActiveFilter}
                            onSortChange={setSortMode}
                            onOpenPost={(postId) => navigate({ to: `/post/${postId}` as string })}
                            onLoadMore={() => void fetchNextPage()}
                        />
                    </div>
                </main>

                {/* RIGHT COLUMN: Lightweight Contextual Rail (Docked on desktop xl, hidden on pad md/lg to preserve wide feed) */}
                <div className="w-full xl:w-[260px] shrink-0 hidden xl:block self-start sticky top-2 max-h-[calc(100vh-5.5rem)] overflow-y-auto scrollbar-none">
                    <CommunityHubRightRail
                        communityName={community.name}
                        description={community.description}
                        membersCount={displayMembersCount}
                        onlineCount={community.onlineNow ?? 1}
                        contributors={contributorsData}
                        nextEvent={FEATURE_FLAGS.communityEvents ? upcomingEventsData[0] : undefined}
                        onNavigateNav={handleNavChange}
                        isManageView={isManageView}
                        userRole={userRole}
                        pendingCount={pendingCount}
                        reportsCount={reportsCount}
                        modsCount={modsCount}
                        gameSlug={resolvedGameSlug}
                        gameName={gameData?.name || community.gameName}
                        gameData={gameData}
                        rules={community.rules}
                    />
                </div>
            </div>
        </div>
    );
}
