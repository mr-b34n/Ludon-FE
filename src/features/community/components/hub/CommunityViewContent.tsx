import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { EmptyState } from "@/shared/components/ui";
import { PushPin as faThumbtack, Shield as faShieldHalved, Lock as faLock } from "@phosphor-icons/react";
import type { CommunityData } from "@/features/community/types";
import { CreatePostBox } from "@/features/feed/components/CreatePostBox";
import { CommunityHubFeed, type CommunityFeedPost } from "./CommunityHubFeed";
import { CommunityHubMembers } from "./CommunityHubMembers";
import { CommunityHubMediaView, type MediaItem } from "./CommunityHubMediaView";
import { CommunityHubEventsView } from "./CommunityHubEventsView";
import { CommunityHubAboutView } from "./CommunityHubAboutView";
import { CommunityHubPinned, type PinnedThreadItem } from "./CommunityHubPinned";
import type { ContributorItem, UpcomingEventTimelineItem } from "./CommunityHubRightRail";
import { CommunityManageOverview } from "./CommunityManageOverview";
import { CommunityManageModeration } from "./CommunityManageModeration";
import { CommunityManageReports } from "./CommunityManageReports";
import { CommunityManageMembers } from "./CommunityManageMembers";
import { CommunityManageRules } from "./CommunityManageRules";
import { CommunityManageSettings } from "./CommunityManageSettings";

interface CommunityViewContentProps {
    activeNav: string;
    community: CommunityData;
    displayMembersCount: number;
    userRole: "owner" | "admin" | "moderator" | "member";
    isUserJoined: boolean;
    resolvedGameSlug?: string;
    gameName?: string;
    contributorsData: ContributorItem[];
    mediaGalleryData: MediaItem[];
    upcomingEventsData: UpcomingEventTimelineItem[];
    pinnedFeedPosts: CommunityFeedPost[];
    pinnedThreadsData: PinnedThreadItem[];
    filteredFeedPosts: CommunityFeedPost[];
    activeFilter: string;
    sortMode: "hot" | "new" | "unanswered" | "top";
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    onNavigateNav: (navId: string) => void;
    onFilterChange: (filter: string) => void;
    onSortChange: (mode: "hot" | "new") => void;
    onOpenPost: (postId: string) => void;
    onLoadMore: () => void;
}

export function CommunityViewContent({
    activeNav,
    community,
    displayMembersCount,
    userRole,
    isUserJoined,
    resolvedGameSlug,
    gameName,
    contributorsData,
    mediaGalleryData,
    upcomingEventsData,
    pinnedFeedPosts,
    pinnedThreadsData,
    filteredFeedPosts,
    activeFilter,
    sortMode,
    hasNextPage,
    isFetchingNextPage,
    onNavigateNav,
    onFilterChange,
    onSortChange,
    onOpenPost,
    onLoadMore,
}: CommunityViewContentProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const isStaff = userRole === "owner" || userRole === "admin" || userRole === "moderator";
    const isOwnerOrAdmin = userRole === "owner" || userRole === "admin";

    if (activeNav.startsWith("manage-") && !isStaff) {
        return (
            <EmptyState
                variant="inner"
                icon={<FontAwesomeIcon icon={faShieldHalved} />}
                title={t("hub.communitymanagemembers_51")}
                description={t("hub.communitymanagemembers_52")}
                action={
                    <button
                        type="button"
                        onClick={() => onNavigateNav("home")}
                        className="px-4 py-1.5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                        {t("hub.navHome")}
                    </button>
                }
            />
        );
    }

    if (activeNav === "manage-overview") {
        return (
            <CommunityManageOverview
                communityId={String(community.id)}
                communityName={community.name}
                totalMembers={community.members}
                userRole={userRole}
                onNavigate={onNavigateNav}
            />
        );
    }

    if (activeNav === "manage-moderation") {
        return (
            <CommunityManageModeration
                communityId={String(community.id)}
                communityName={community.name}
                initialTab="queue"
                userRole={userRole}
                onNavigateRules={() => onNavigateNav("manage-rules")}
                onNavigateReports={() => onNavigateNav("manage-reports")}
            />
        );
    }

    if (activeNav === "manage-reports") {
        return (
            <CommunityManageReports
                communityId={String(community.id)}
                communityName={community.name}
                userRole={userRole}
                onNavigateRules={() => onNavigateNav("manage-rules")}
            />
        );
    }

    if (activeNav === "manage-members") {
        return (
            <CommunityManageMembers
                communityId={String(community.id)}
                communityName={community.name}
                userRole={userRole}
                onViewProfile={(userId) => navigate({ to: "/profile/$userId", params: { userId } })}
            />
        );
    }

    if (activeNav === "manage-rules") {
        return (
            <CommunityManageRules
                communityId={String(community.id)}
                communityName={community.name}
                initialRules={Array.isArray(community.rules) ? JSON.stringify(community.rules) : community.rules}
            />
        );
    }

    if (activeNav === "manage-settings") {
        if (!isOwnerOrAdmin) {
            return (
                <EmptyState
                    variant="inner"
                    icon={<FontAwesomeIcon icon={faShieldHalved} />}
                    title={t("hub.ownerOnlyTitle", { defaultValue: "Chỉ chủ sở hữu cộng đồng mới có quyền cài đặt" })}
                    action={
                        <button
                            type="button"
                            onClick={() => onNavigateNav("manage-overview")}
                            className="px-4 py-1.5 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-semibold cursor-pointer transition-colors"
                        >
                            {t("hub.communitymanageoverview_131")}
                        </button>
                    }
                />
            );
        }
        return (
            <CommunityManageSettings
                communityId={String(community.id)}
                communityName={community.name}
                communityDescription={community.description}
                communitySlug={String(community.slug || community.id)}
                communityTags={community.tags}
                communityPrivacy={community.privacy}
                communityLogo={community.logo}
                communityBackdrop={community.backdrop}
                membersCount={displayMembersCount}
                gameName={gameName || community.gameName}
                userRole={userRole}
                onNavigateRules={() => onNavigateNav("manage-rules")}
            />
        );
    }

    if (activeNav === "members") {
        return (
            <CommunityHubMembers
                communityId={String(community.id)}
                communityName={community.name}
                contributors={contributorsData}
            />
        );
    }

    if (activeNav === "media") {
        return (
            <CommunityHubMediaView
                communityName={community.name}
                mediaItems={mediaGalleryData}
                onItemClick={onOpenPost}
            />
        );
    }

    if (activeNav === "events") {
        return (
            <CommunityHubEventsView
                communityName={community.name}
                events={upcomingEventsData}
            />
        );
    }

    if (activeNav === "pinned") {
        return (
            <div className="w-full flex flex-col gap-4">
                {pinnedFeedPosts.length > 0 ? (
                    <CommunityHubPinned pinnedThreads={pinnedThreadsData} onThreadClick={onOpenPost} />
                ) : (
                    <EmptyState
                        variant="dashed"
                        icon={<FontAwesomeIcon icon={faThumbtack} className="text-xl rotate-45" />}
                        title={t("hub.noPinnedPostsTitle")}
                        description={t("hub.noPinnedPostsDesc")}
                    />
                )}
            </div>
        );
    }

    if (activeNav === "rules" || activeNav === "about" || activeNav === "wiki" || activeNav === "links") {
        return (
            <CommunityHubAboutView
                viewType={activeNav}
                communityName={community.name}
                description={community.description}
                customRules={Array.isArray(community.rules) ? JSON.stringify(community.rules) : community.rules}
                gameSlug={resolvedGameSlug}
                gameName={gameName || community.gameName}
            />
        );
    }

    return (
        <>
            {isUserJoined && (activeNav === "home" || activeNav === "discussions") && (
                community.isLocked && !isStaff ? (
                    <div className="w-full px-4 py-3 rounded-xl bg-rose-950/30 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2">
                        <FontAwesomeIcon icon={faLock} className="text-rose-400 shrink-0" />
                        <span>{t("hub.communityLockedNotice", { defaultValue: "Cộng đồng này hiện đang tạm khóa đăng bài mới." })}</span>
                    </div>
                ) : (
                    <div className="w-full mb-1">
                        <CreatePostBox defaultCommunityId={community.id} hideCommunity />
                    </div>
                )
            )}
            <CommunityHubFeed
                posts={filteredFeedPosts}
                activeFilter={activeFilter}
                onFilterChange={onFilterChange}
                sortMode={sortMode}
                onSortChange={onSortChange}
                onPostClick={onOpenPost}
                communityId={String(community.id)}
                communityName={community.name}
                hasNextPage={hasNextPage}
                isFetchingNextPage={isFetchingNextPage}
                onLoadMore={onLoadMore}
            />
        </>
    );
}
