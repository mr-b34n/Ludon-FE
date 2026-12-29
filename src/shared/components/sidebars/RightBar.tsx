import { useMemo, useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
    ArrowUp,
    ChartBar,
    ChatCircle,
    Link as LinkIcon,
    PaperPlaneTilt,
} from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import {
    useTrendingPostsQuery,
    useFriendsQuery,
} from "@/shared/api/useQueries";
import { messagesApi } from "@/shared/api";
import { useAuthStore } from "@/features/auth";
import { useMessagesStore } from "@/features/messages/store/useMessagesStore";
import {
    Badge,
    ErrorState,
    Skeleton,
    TabBar,
    UserAvatar,
    isRealAvatarUrl,
} from "@/shared/components/ui";
import { AppIcon } from "@/shared/components/ui/Icon";
import { FEATURE_FLAGS } from "@/shared/config/featureFlags";
import {
    TRENDING_RANK_CONFIGS,
    TRENDING_TIMEFRAMES,
    extractTrendingPosts,
    type TrendingPostItem,
    type TrendingRankShape,
    type TrendingTimeframeId,
} from "./rightBarUtils";

export type { TrendingPostItem };

const SectionTitle = ({ label }: { label: string }) => (
    <div className="pb-1.5 mb-2">
        <span className="text-xs font-semibold text-text-muted">
            {label}
        </span>
    </div>
);

interface FriendOnlineItem {
    id?: string;
    username?: string;
    name: string;
    game: string;
    detail: string;
    avatar: string;
    status: "online" | "in-game" | "offline";
    playtime?: string;
}

export interface UpcomingEventItem {
    id: string | number;
    date: string;
    title: string;
    subtitle?: string;
}

export interface RightBarProps {
    friends?: FriendOnlineItem[];
    trending?: TrendingPostItem[];
    events?: UpcomingEventItem[];
    isLoadingFriends?: boolean;
    isLoadingTrending?: boolean;
    isLoadingEvents?: boolean;
    errorFriends?: boolean | string | null;
    errorTrending?: boolean | string | null;
    errorEvents?: boolean | string | null;
    onRetryFriends?: () => void;
    onRetryTrending?: () => void;
    onRetryEvents?: () => void;
}

const FRIEND_LIST: FriendOnlineItem[] = [];
const EVENTS: UpcomingEventItem[] = [];

const RightBarSkeleton = () => (
    <div className="flex flex-col gap-1.5 py-1">
        <Skeleton step={0} className="h-3 w-4/5 rounded" />
        <Skeleton step={1} className="h-2.5 w-1/2 rounded" />
    </div>
);

const SHAPE_ELEMENTS: Record<TrendingRankShape, React.ReactNode> = {
    circle: <circle cx="12" cy="12" r="9.5" />,
    square: <rect x="3.5" y="3.5" width="17" height="17" rx="4" />,
    triangle: (
        <path d="M10.73 3.77 Q12 1.5 13.27 3.77 L21.53 18.53 Q22.8 20.8 20.2 20.8 L3.8 20.8 Q1.2 20.8 2.47 18.53 Z" />
    ),
};

const TrendingRankBadge = ({ index }: { index: number }) => {
    const config = TRENDING_RANK_CONFIGS[index % TRENDING_RANK_CONFIGS.length];
    const isTriangle = config.shape === "triangle";

    return (
        <span
            data-rank-shape={config.shape}
            className="relative inline-flex items-center justify-center w-6 h-6 shrink-0 text-slate-950"
        >
            <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className={`w-6 h-6 ${config.shapeClassName}`}
            >
                {SHAPE_ELEMENTS[config.shape]}
            </svg>
            <span
                className={`absolute inset-0 flex items-center justify-center font-mono tabular-nums text-[11px] font-black leading-none ${
                    isTriangle ? "pt-1" : ""
                }`}
            >
                {index + 1}
            </span>
        </span>
    );
};

export const RightBar = ({
    friends = FRIEND_LIST,
    trending: customTrending,
    events = EVENTS,
    isLoadingFriends = false,
    isLoadingTrending: customIsLoadingTrending,
    isLoadingEvents = false,
    errorFriends = null,
    errorTrending: customErrorTrending = null,
    errorEvents = null,
    onRetryFriends,
    onRetryTrending: customOnRetryTrending,
    onRetryEvents,
}: RightBarProps) => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [trendingTimeframe, setTrendingTimeframe] = useState<TrendingTimeframeId>("30");
    const trendingDays =
        TRENDING_TIMEFRAMES.find((tf) => tf.id === trendingTimeframe)?.days ?? 30;

    // Auto-query trending posts if not explicitly provided via props
    const isAutoQuery = customTrending === undefined;
    const {
        data: queryTrendingData,
        isLoading: isAutoLoading,
        isError: isAutoError,
        refetch: refetchTrending,
    } = useTrendingPostsQuery(
        { limit: 3, days: trendingDays },
        { enabled: isAutoQuery },
    );

    const currentUser = useAuthStore((s) => s.user);
    const isAutoFriends = friends === FRIEND_LIST;
    const {
        data: queryFriendsData,
        isLoading: isAutoFriendsLoading,
        isError: isAutoFriendsError,
        refetch: refetchFriends,
    } = useFriendsQuery(isAutoFriends && Boolean(currentUser));

    const onlineUserIds = useMessagesStore((s) => s.onlineUserIds);
    const mergeOnlineUsers = useMessagesStore((s) => s.mergeOnlineUsers);

    const friendProfileIds = useMemo(() => {
        if (!queryFriendsData || !Array.isArray(queryFriendsData)) return [];
        return queryFriendsData
            .map((f) => {
                const profile = f.friend || f.user || (f.requesterId === currentUser?.id ? f.addressee : f.requester);
                return profile?.id || "";
            })
            .filter(Boolean);
    }, [queryFriendsData, currentUser]);

    // Fetch real Redis presence for friends
    useEffect(() => {
        if (!currentUser || friendProfileIds.length === 0) return;
        let cancelled = false;
        const fetchPresence = () => {
            messagesApi
                .getPresence(friendProfileIds)
                .then((res) => {
                    if (!cancelled && Array.isArray(res?.onlineUserIds)) {
                        mergeOnlineUsers(friendProfileIds, res.onlineUserIds);
                    }
                })
                .catch(() => {});
        };
        fetchPresence();
        const interval = window.setInterval(fetchPresence, 60_000);
        return () => {
            cancelled = true;
            window.clearInterval(interval);
        };
    }, [currentUser, friendProfileIds, mergeOnlineUsers]);

    const autoFriendsList: FriendOnlineItem[] = useMemo(() => {
        if (!queryFriendsData || !Array.isArray(queryFriendsData)) return [];
        const items: FriendOnlineItem[] = [];
        for (const f of queryFriendsData) {
            const profile = f.friend || f.user || (f.requesterId === currentUser?.id ? f.addressee : f.requester);
            const id = profile?.id;
            const isOnline = id ? Boolean(onlineUserIds[id]) : false;
            if (!isOnline) continue;

            const username = profile?.username;
            const name = profile?.name || profile?.username || "Gamer";
            const avatar = profile?.customAvatar || profile?.avatarUrl || profile?.avatar || "";
            const status: "online" | "in-game" =
                profile?.status === "in-game" ? "in-game" : "online";
            items.push({
                id,
                username,
                name,
                game: status === "in-game" ? t("common.playingNow") : t("common.onlineStatus"),
                detail: `@${username || name}`,
                avatar,
                status,
            });
        }
        return items;
    }, [queryFriendsData, currentUser, onlineUserIds, t]);

    const finalFriends = useMemo(() => {
        const source = isAutoFriends ? autoFriendsList : friends;
        return source.filter((friend) => friend.status !== "offline");
    }, [isAutoFriends, autoFriendsList, friends]);
    const finalIsLoadingFriends = isAutoFriends ? (Boolean(currentUser) && isAutoFriendsLoading) : isLoadingFriends;
    const finalErrorFriends = isAutoFriends ? (isAutoFriendsError ? t('common.failedToLoad', { defaultValue: 'Unable to load.' }) : null) : errorFriends;
    const finalOnRetryFriends = isAutoFriends ? (() => { void refetchFriends(); }) : onRetryFriends;

    const autoTrendingList: TrendingPostItem[] = useMemo(
        () =>
            extractTrendingPosts(
                queryTrendingData,
                t("common.untitled"),
                t("common.general"),
            ),
        [queryTrendingData, t],
    );

    const finalTrending = customTrending ?? autoTrendingList;
    const finalIsLoadingTrending = customIsLoadingTrending ?? (isAutoQuery ? isAutoLoading : false);
    const finalErrorTrending = customErrorTrending ?? (isAutoQuery && isAutoError ? true : null);
    const finalOnRetryTrending = customOnRetryTrending ?? (() => { void refetchTrending(); });

    const displayFriends = finalFriends.slice(0, 4);
    const displayTrending = finalTrending.slice(0, 3);
    const displayEvents = events.slice(0, 3);

    const showFriendsSection = Boolean(currentUser) || !isAutoFriends || isLoadingFriends || Boolean(errorFriends);
    const showUpcomingSection =
        FEATURE_FLAGS.rightBarEvents &&
        (displayEvents.length > 0 || isLoadingEvents || Boolean(errorEvents));

    return (
        <div className="w-full flex flex-col gap-4 py-1 select-none text-text [&>*+*]:border-t [&>*+*]:border-divider-primary/60 [&>*+*]:pt-3.5">
            {/* 1. FRIENDS ONLINE SECTION */}
            {showFriendsSection && (
                <div className="flex flex-col">
                    <SectionTitle label={t('common.onlineLabel', { defaultValue: 'Friends Online' })} />

                    {finalIsLoadingFriends ? (
                        <RightBarSkeleton />
                    ) : finalErrorFriends ? (
                        <ErrorState
                            variant="compact"
                            message={typeof finalErrorFriends === 'string' ? finalErrorFriends : t('common.failedToLoad', { defaultValue: 'Unable to load.' })}
                            onRetry={finalOnRetryFriends}
                            retryLabel={t('common.retry', { defaultValue: 'Retry' })}
                        />
                    ) : displayFriends.length === 0 ? (
                        <p className="text-xs text-text-muted leading-relaxed py-0.5">
                            {t('common.noOnlineFriends', { defaultValue: 'No friends online right now.' })}
                        </p>
                    ) : (
                        <div className="flex flex-col gap-1">
                            {displayFriends.map((m) => (
                                <div
                                    key={m.id || m.name}
                                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface-hover/70 transition-colors group"
                                >
                                    <Link
                                        to="/profile/$userId"
                                        params={{ userId: `@${m.username || m.name}` }}
                                        className="flex items-center gap-2.5 min-w-0 flex-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                        title={t('common.viewProfileOf', { name: m.name, defaultValue: `Xem trang cá nhân của ${m.name}` })}
                                    >
                                        <UserAvatar
                                            src={m.avatar}
                                            name={m.name}
                                            status={m.status === "offline" ? "offline" : "online"}
                                            statusClassName={
                                                m.status === "in-game"
                                                    ? "bg-sky-400 w-1.5 h-1.5 bottom-0 right-0 ring-[1.5px]"
                                                    : "w-1.5 h-1.5 bottom-0 right-0 ring-[1.5px]"
                                            }
                                            className="w-7 h-7"
                                            textClassName="text-[11px]"
                                        />

                                        <div className="flex flex-col min-w-0 flex-1 leading-tight">
                                            <p className="text-xs font-bold text-text truncate group-hover:text-primary transition-colors">
                                                {m.name}
                                            </p>
                                            <p className="text-[11px] text-text-muted truncate mt-0.5">
                                                <span className={m.status !== "offline" ? "font-semibold text-emerald-400" : "font-medium text-text-faint"}>
                                                    {m.game}
                                                </span>
                                                {m.detail && <span className="text-text-faint ml-1">· {m.detail}</span>}
                                            </p>
                                        </div>
                                    </Link>

                                    {m.id && currentUser && (
                                        <button
                                            type="button"
                                            onClick={() => navigate({ to: "/messages", search: { userId: m.id } as Record<string, unknown> })}
                                            title={t("common.messageUser", { name: m.name })}
                                            aria-label={t("common.messageUser", { name: m.name })}
                                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-7 h-7 rounded-full flex items-center justify-center text-text-muted hover:text-primary hover:bg-primary/10 transition-[opacity,color,background-color] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                        >
                                            <PaperPlaneTilt weight="fill" className="size-3.5" />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* 2. TRENDING POSTS */}
            <div className="flex flex-col">
                <div className="flex items-center justify-between gap-2 pb-1.5 mb-2">
                    <span className="text-xs font-semibold text-text-muted">
                        {t('common.trending', { defaultValue: 'Trending' })}
                    </span>

                    {isAutoQuery && (
                        <TabBar
                            items={TRENDING_TIMEFRAMES}
                            value={trendingTimeframe}
                            onChange={setTrendingTimeframe}
                            ariaLabel={t('common.trendingTimeframe', { defaultValue: 'Trending timeframe' })}
                            variant="pill"
                            size="sm"
                            className="p-0.5 gap-0.5"
                            tabClassName="px-2 py-0.5 text-[10px] leading-none"
                        />
                    )}
                </div>

                {finalIsLoadingTrending ? (
                    <RightBarSkeleton />
                ) : finalErrorTrending ? (
                    <ErrorState
                        variant="compact"
                        message={typeof finalErrorTrending === 'string' ? finalErrorTrending : t('common.failedToLoad', { defaultValue: 'Unable to load.' })}
                        onRetry={finalOnRetryTrending}
                        retryLabel={t('common.retry', { defaultValue: 'Retry' })}
                    />
                ) : displayTrending.length === 0 ? (
                    <div className="flex flex-col gap-1 py-0.5">
                        <p className="text-xs text-text-muted leading-relaxed">
                            {t('common.noTrendingPosts', { defaultValue: 'Nothing trending at the moment.' })}
                        </p>
                        <div>
                            <Link
                                to="/community"
                                className="text-[11px] font-medium text-text-muted hover:text-primary transition-colors cursor-pointer inline-flex items-center gap-1 group underline underline-offset-2 decoration-border/80 hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 rounded"
                            >
                                <span>{t('common.exploreCommunities', { defaultValue: 'Explore communities' })}</span>
                                <span className="group-hover:translate-x-0.5 transition-transform text-[10px]">→</span>
                            </Link>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-1">
                        {displayTrending.map((post, idx) => {
                            const avatarSrc = isRealAvatarUrl(post.communityLogo)
                                ? post.communityLogo
                                : isRealAvatarUrl(post.authorAvatar)
                                  ? post.authorAvatar
                                  : null;

                            return (
                                <Link
                                    key={post.id}
                                    to="/post/$postId"
                                    params={{ postId: post.postId }}
                                    className="flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-surface-hover/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                >
                                    <TrendingRankBadge index={idx} />

                                    <div className="flex flex-col min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1.5 min-w-0">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                {avatarSrc && (
                                                    <img
                                                        src={avatarSrc}
                                                        alt=""
                                                        width={16}
                                                        height={16}
                                                        loading="lazy"
                                                        decoding="async"
                                                        className="w-4 h-4 rounded-full object-cover shrink-0 ring-1 ring-border/60"
                                                    />
                                                )}
                                                <span className="text-[11px] font-semibold text-text-muted truncate">
                                                    {post.game}
                                                </span>
                                            </div>

                                            {post.postType === "poll" && (
                                                <Badge
                                                    variant="info"
                                                    size="xs"
                                                    icon={<AppIcon icon={ChartBar} className="size-2.5" />}
                                                >
                                                    {typeof post.totalVoters === "number"
                                                        ? post.totalVoters
                                                        : t("common.pollLabel", { defaultValue: "Poll" })}
                                                </Badge>
                                            )}
                                            {post.postType === "link" && (
                                                <Badge
                                                    variant="neutral"
                                                    size="xs"
                                                    icon={<AppIcon icon={LinkIcon} className="size-2.5" />}
                                                >
                                                    {t("common.linkLabel", { defaultValue: "Link" })}
                                                </Badge>
                                            )}
                                        </div>

                                        <p className="text-xs font-bold text-text leading-snug line-clamp-2 mt-0.5">
                                            {post.title}
                                        </p>

                                        <div className="text-[11px] text-text-faint mt-1 flex items-center gap-2.5 tabular-nums">
                                            {typeof post.votes === "number" && (
                                                <span className="inline-flex items-center gap-0.5">
                                                    <AppIcon icon={ArrowUp} className="size-2.5 text-text-muted" />
                                                    <span>{post.votes}</span>
                                                </span>
                                            )}
                                            <span className="inline-flex items-center gap-1">
                                                <AppIcon icon={ChatCircle} className="size-2.5 text-text-muted" />
                                                <span>
                                                    {post.replies} {t('common.replies', { defaultValue: 'phản hồi' })}
                                                </span>
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* 3. UPCOMING TIMELINE */}
            {FEATURE_FLAGS.rightBarEvents && showUpcomingSection && (
                <div className="flex flex-col">
                    <SectionTitle label={t('common.upcoming', { defaultValue: 'Upcoming' })} />

                    {isLoadingEvents ? (
                        <RightBarSkeleton />
                    ) : errorEvents ? (
                        <ErrorState
                            variant="compact"
                            message={typeof errorEvents === 'string' ? errorEvents : t('common.failedToLoad', { defaultValue: 'Unable to load.' })}
                            onRetry={onRetryEvents}
                            retryLabel={t('common.retry', { defaultValue: 'Retry' })}
                        />
                    ) : (
                        <div className="flex flex-col pl-2 border-l-2 border-border/60 gap-3.5 my-1 ml-1.5">
                            {displayEvents.map((ev) => (
                                <div
                                    key={ev.id}
                                    className="relative pl-3 flex flex-col group"
                                >
                                    <span className="absolute -left-[18px] top-1 w-2.5 h-2.5 rounded-full bg-surface ring-2 ring-primary shrink-0" />
                                    <span className="text-[10px] font-black text-primary tracking-wider uppercase font-mono">
                                        {ev.date}
                                    </span>
                                    <p className="text-xs font-bold text-text leading-tight mt-0.5">
                                        {ev.title}
                                    </p>
                                    {ev.subtitle && (
                                        <span className="text-[11px] text-text-muted mt-0.5 leading-snug">
                                            {ev.subtitle}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
