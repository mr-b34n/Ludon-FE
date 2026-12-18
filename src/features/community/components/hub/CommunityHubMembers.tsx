import { useTranslation } from "@/shared/hooks/useTranslate";
import { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    UserAvatar,
    Skeleton,
    TabBar,
    SearchInput,
    EmptyState,
    ErrorState,
    Badge,
    LoadMoreFooter,
} from "@/shared/components/ui";
import { Users as faUsers, Crown as faCrown, Shield as faShieldHalved } from "@phosphor-icons/react";
import { useInfiniteCommunityMembersQuery, useInfiniteSearchCommunityMembersQuery } from "@/shared/api/useQueries";
import { extractMemberList } from "@/shared/api";
import type { CommunityMemberRoleFilter } from "@/shared/api/types/community.types";
import type { ContributorItem } from "./CommunityHubRightRail";

const MEMBERS_PAGE_SIZE = 20;

interface MemberItem {
    id: string;
    profileTarget: string;
    name: string;
    handle: string;
    avatar: string;
    role: "Admin" | "Moderator" | "VIP" | "Member";
    points: number;
    isOnline: boolean;
}

interface CommunityHubMembersProps {
    communityId?: string;
    communityName: string;
    contributors?: ContributorItem[];
}

interface GenericMemberObj {
    userId?: string;
    id?: string;
    role?: string;
    userRole?: string;
    status?: string;
    isOnline?: boolean;
    points?: number;
    displayName?: string;
    name?: string;
    username?: string;
    email?: string;
    avatar?: string;
    avatarUrl?: string;
    user?: {
        id?: string;
        displayName?: string;
        name?: string;
        username?: string;
        avatar?: string;
        avatarUrl?: string;
    };
}

export const CommunityHubMembers = ({
    communityId,
}: CommunityHubMembersProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [activeRole, setActiveRole] = useState<CommunityMemberRoleFilter>("owner");
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedKeyword, setDebouncedKeyword] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedKeyword(searchQuery.trim());
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Query paginated active members filtered by role on server; switch cleanly to /members/search when keyword is present
    const shouldRemoteSearch = debouncedKeyword.length >= 1;
    const {
        data: baseMembersPages,
        isLoading: isBaseMembersLoading,
        isError: isBaseMembersError,
        hasNextPage: hasMoreBaseMembers,
        isFetchingNextPage: isFetchingMoreBaseMembers,
        fetchNextPage: fetchMoreBaseMembers,
        refetch: refetchBaseMembers,
    } = useInfiniteCommunityMembersQuery(
        communityId || "",
        { limit: MEMBERS_PAGE_SIZE, role: activeRole },
        { enabled: Boolean(communityId) && !shouldRemoteSearch },
    );
    const {
        data: searchedMembersPages,
        isLoading: isSearchMembersLoading,
        isError: isSearchMembersError,
        hasNextPage: hasMoreSearchedMembers,
        isFetchingNextPage: isFetchingMoreSearchedMembers,
        fetchNextPage: fetchMoreSearchedMembers,
        refetch: refetchSearchedMembers,
    } = useInfiniteSearchCommunityMembersQuery(
        communityId || "",
        { keyword: debouncedKeyword, limit: MEMBERS_PAGE_SIZE, role: activeRole },
        { enabled: Boolean(communityId) && shouldRemoteSearch },
    );

    const activeInfiniteData = shouldRemoteSearch ? searchedMembersPages : baseMembersPages;
    const apiPages = useMemo(() => activeInfiniteData?.pages ?? [], [activeInfiniteData]);
    const isMembersLoading = shouldRemoteSearch ? isSearchMembersLoading : isBaseMembersLoading;
    const isMembersError = shouldRemoteSearch ? isSearchMembersError : isBaseMembersError;
    const hasNextPage = shouldRemoteSearch ? Boolean(hasMoreSearchedMembers) : Boolean(hasMoreBaseMembers);
    const isFetchingNextPage = shouldRemoteSearch ? isFetchingMoreSearchedMembers : isFetchingMoreBaseMembers;
    const fetchNextPage = shouldRemoteSearch ? fetchMoreSearchedMembers : fetchMoreBaseMembers;
    const refetchMembers = shouldRemoteSearch ? refetchSearchedMembers : refetchBaseMembers;

    const sentinelRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = sentinelRef.current;
        if (!el || !hasNextPage || isFetchingNextPage || typeof IntersectionObserver === "undefined") return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    void fetchNextPage();
                }
            },
            { rootMargin: "200px" },
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

    const apiMappedMembers: MemberItem[] = useMemo(() => {
        if (!apiPages.length) return [];

        const seenIds = new Set<string>();
        const mapped: MemberItem[] = [];

        for (const pageData of apiPages) {
            const extracted = extractMemberList(pageData);
            for (let idx = 0; idx < extracted.length; idx++) {
                const m = extracted[idx] as GenericMemberObj;
                const uid = String(m.userId || m.id || m.user?.id || "");
                if (uid && seenIds.has(uid)) continue;
                if (uid) seenIds.add(uid);

                let roleLabel: MemberItem["role"] = "Member";
                const roleLower = String(m.role || m.userRole || "").toLowerCase();
                if (roleLower === "owner" || roleLower === "admin") roleLabel = "Admin";
                else if (roleLower === "moderator" || roleLower === "mod") roleLabel = "Moderator";

                const name =
                    m.user?.displayName ||
                    m.user?.name ||
                    m.user?.username ||
                    m.displayName ||
                    m.name ||
                    m.username ||
                    m.email ||
                    (uid ? t("hub.memberWithId", { id: uid.slice(0, 6) }) : t("hub.memberNumber", { num: mapped.length + 1 }));

                const realUsername = m.user?.username || m.username;
                const handleRaw =
                    realUsername ||
                    m.user?.name ||
                    m.name ||
                    uid ||
                    `user_${mapped.length}`;
                const handle = String(handleRaw).startsWith("@") ? String(handleRaw) : `@${handleRaw}`;
                const profileTarget = realUsername
                    ? String(realUsername).replace(/^@/, "")
                    : uid;

                const avatar =
                    m.user?.avatar ||
                    m.user?.avatarUrl ||
                    m.avatar ||
                    m.avatarUrl ||
                    "";

                mapped.push({
                    id: uid || String(mapped.length),
                    profileTarget,
                    name: String(name),
                    handle,
                    avatar,
                    role: roleLabel,
                    points: typeof m.points === "number" ? m.points : 0,
                    isOnline: m.isOnline === true,
                });
            }
        }

        return mapped;
    }, [apiPages, t]);

    const filteredMembers = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query || shouldRemoteSearch) return apiMappedMembers;
        // Immediate local feedback while 300ms debounce waits for remote search
        return apiMappedMembers.filter(
            (m) =>
                m.name.toLowerCase().includes(query) ||
                m.handle.toLowerCase().includes(query),
        );
    }, [apiMappedMembers, searchQuery, shouldRemoteSearch]);

    const handleOpenProfile = (target: string) => {
        if (!target) return;
        navigate({
            to: "/profile/$userId",
            params: { userId: target },
        });
    };

    const getRoleBadge = (role: MemberItem["role"]) => {
        switch (role) {
            case "Admin":
                return (
                    <Badge variant="danger" icon={<FontAwesomeIcon icon={faCrown} className="text-[10px]" />}>
                        {t("hub.roleAdmin")}
                    </Badge>
                );
            case "Moderator":
                return (
                    <Badge variant="primary" icon={<FontAwesomeIcon icon={faShieldHalved} className="text-[10px]" />}>
                        {t("hub.roleMod")}
                    </Badge>
                );
            case "VIP":
                return <Badge variant="gold">{t("hub.roleVip")}</Badge>;
            default:
                return <Badge variant="neutral">{t("hub.roleMember")}</Badge>;
        }
    };

    return (
        <div className="w-full flex flex-col gap-4 select-none">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/40 pb-3">
                <TabBar
                    items={[
                        {
                            id: "owner" as const,
                            label: t("hub.tabRoleAdmin"),
                        },
                        {
                            id: "moderator" as const,
                            label: t("hub.tabRoleModerator"),
                        },
                        {
                            id: "member" as const,
                            label: t("hub.tabRoleMember"),
                        },
                    ]}
                    value={activeRole}
                    onChange={setActiveRole}
                    variant="segmented"
                    size="sm"
                    className="w-fit self-start"
                />

                {/* Search Bar */}
                <SearchInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder={t("hub.communityhubmembers_33")}
                    ariaLabel={t("hub.communityhubmembers_33")}
                    className="w-full sm:w-64"
                    inputClassName="py-1.5 text-xs"
                />
            </div>

            {/* View Render */}
            {isMembersLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 animate-fade-in">
                    {Array.from({ length: 6 }).map((_, idx) => (
                        <div
                            key={`member-skel-${idx}`}
                            className="px-3 py-2.5 rounded-xl bg-surface-inner/60 flex items-center justify-between gap-2.5"
                        >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <Skeleton step={0} className="w-9 h-9 rounded-full shrink-0" />
                                <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                    <Skeleton step={1} className="h-3.5 w-28 rounded-md" />
                                    <Skeleton step={2} className="h-3 w-20 rounded-md" />
                                </div>
                            </div>
                            <Skeleton step={3} className="h-5 w-16 rounded-full shrink-0" />
                        </div>
                    ))}
                </div>
            ) : isMembersError ? (
                <ErrorState
                    variant="default"
                    icon={<FontAwesomeIcon icon={faUsers} className="text-lg" />}
                    message={t("community.membersLoadError", { defaultValue: "Không thể tải danh sách thành viên." })}
                    onRetry={() => void refetchMembers()}
                    retryLabel={t("common.retry", { defaultValue: "Thử lại" })}
                />
            ) : filteredMembers.length === 0 ? (
                <EmptyState
                    variant="inner"
                    icon={<FontAwesomeIcon icon={faUsers} />}
                    title={t("hub.communityhubmembers_34")}
                    action={
                        searchQuery ? (
                            <button
                                type="button"
                                onClick={() => setSearchQuery("")}
                                className="px-3 py-1 rounded-lg bg-surface hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text cursor-pointer transition-colors"
                            >
                                {t("hub.clearSearch", { defaultValue: "Xóa tìm kiếm" })}
                            </button>
                        ) : undefined
                    }
                />
            ) : (
            <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredMembers.map((member, idx) => {
                        const isClickable = Boolean(member.profileTarget);
                        return (
                            <div
                                key={`${member.id}-${idx}`}
                                role={isClickable ? "button" : undefined}
                                tabIndex={isClickable ? 0 : undefined}
                                onClick={isClickable ? () => handleOpenProfile(member.profileTarget) : undefined}
                                onKeyDown={
                                    isClickable
                                        ? (e) => {
                                              if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                                                  e.preventDefault();
                                                  handleOpenProfile(member.profileTarget);
                                              }
                                          }
                                        : undefined
                                }
                                className={`group px-3 py-2.5 rounded-xl bg-surface-inner/60 hover:bg-surface-inner transition-colors flex items-center justify-between gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 ${
                                    isClickable ? "cursor-pointer" : ""
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <UserAvatar
                                        src={member.avatar}
                                        name={member.name || member.handle}
                                        className="w-9 h-9"
                                        textClassName="text-sm"
                                        status={member.isOnline ? "online" : undefined}
                                    />

                                    <div className="flex flex-col min-w-0">
                                        <span className="text-sm font-semibold leading-tight text-text group-hover:text-primary transition-colors truncate">
                                            {member.name}
                                        </span>
                                        <span className="text-xs leading-tight text-text-muted truncate mt-0.5">
                                            {member.handle}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-col items-end gap-1 shrink-0">
                                    {getRoleBadge(member.role)}
                                    {member.points > 0 && (
                                        <span className="text-[11px] font-medium text-text-faint tabular-nums">
                                            {member.points} {t("hub.pointsSuffix")}
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
                {(hasNextPage || isFetchingNextPage || apiPages.length > 1) && (
                    <LoadMoreFooter
                        hasMore={hasNextPage}
                        isLoading={isFetchingNextPage}
                        onLoadMore={() => void fetchNextPage()}
                        loadMoreLabel={t("hub.loadMoreMembers")}
                        loadingLabel={t("hub.loadingMoreMembers")}
                        endLabel={apiPages.length > 1 ? t("hub.allMembersLoaded") : undefined}
                        sentinelRef={sentinelRef}
                    />
                )}
            </>
            )}
        </div>
    );
};
