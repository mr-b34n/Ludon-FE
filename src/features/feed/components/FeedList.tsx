import { useEffect, useMemo, useRef, useState, useCallback } from "react"
import { Tray as Inbox, Warning as AlertTriangle, X, Compass } from "@phosphor-icons/react"
import { EmptyState, ErrorState, LoadMoreFooter } from "@/shared/components/ui";
import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "@/shared/hooks/useTranslate"

import { prepareAttachmentsForSave } from "@/features/post/helpers/postAttachments";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { getCurrentAuthor, Post, usePostsStore, useFeedNavigationStore, FeedListSkeleton, type PostData } from "@/features/post";

import { useCommunitiesStore } from "@/features/community";
import { CreatePostBox, type CreatePostPayload } from "./CreatePostBox";
import { type PostDataWithSettings } from "../types";
import { useInfinitePostsQuery, useCreatePostMutation } from "@/shared/api/useQueries";
import { mapPostDtoToPostData, extractPostList, postsApi } from "@/shared/api";
import { toast } from "@/shared/store/useToastStore";

function getPostScoreWeight(post: PostData): number {
    const upvotes = typeof post.upvotes === "number" ? post.upvotes : 0;
    const downvotes = typeof post.downvotes === "number" ? post.downvotes : 0;
    const comments = typeof post.commentsCount === "number" ? post.commentsCount : 0;
    return Math.max(1, upvotes - downvotes + comments * 0.5 + 1);
}

function weightedShuffleByScore<T extends PostData>(items: T[], seed: number): T[] {
    if (items.length <= 1) return items;
    let state = (seed || 1) >>> 0;
    const nextRand = () => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return Math.max(1e-9, ((t ^ (t >>> 14)) >>> 0) / 4294967296);
    };
    return items
        .map((item) => ({
            item,
            key: Math.pow(nextRand(), 1 / getPostScoreWeight(item)),
        }))
        .sort((a, b) => b.key - a.key)
        .map(({ item }) => item);
}

export const FeedList = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const isLoggedIn = useAuthStore((state) => !!state.user);
    const shuffleSeed = useFeedNavigationStore((state) => state.shuffleSeed);
    const [initialSeed] = useState(() => Date.now());
    const activeSeed = shuffleSeed > 0 ? shuffleSeed : initialSeed;

    // 1. TanStack Query for Posts with Infinite Pagination
    const {
        data: infinitePostsData,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isLoading: isPostsLoading,
        isError: isPostsQueryError,
        refetch: refetchPosts,
    } = useInfinitePostsQuery({});
    const createPostMutation = useCreatePostMutation();

    const posts = usePostsStore((state) => state.posts);
    const postOverrides = usePostsStore((state) => state.overrides);
    const addPost = usePostsStore((state) => state.addPost);
    const updatePost = usePostsStore((state) => state.updatePost);
    const deletePost = usePostsStore((state) => state.deletePost);

    const communities = useCommunitiesStore((state) => state.communities);
    const getCommunityById = useCommunitiesStore((state) => state.getCommunityById);

    const { joinedCommunities } = useMemo(() => {
        const joined = communities.filter((c) => c.joined || c.isJoined);
        return { joinedCommunities: joined };
    }, [communities]);

    const [hiddenAuthors, setHiddenAuthors] = useState<string[]>([]);
    const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set());
    const [hasError, setHasError] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const sentinelRef = useRef<HTMLDivElement>(null);
    const currentAuthor = getCurrentAuthor();

    const handleDeletePost = useCallback((id: string | number) => {
        deletePost(id);
        setDeletedIds((prev) => new Set(prev).add(String(id)));
    }, [deletePost]);

    const handleCreatePost = useCallback(async ({ type = "standard", title, content, linkUrl, poll, attachments, privacy, tags, allowComments, pinned, isSpoiler, isNsfw, communityId }: CreatePostPayload) => {
        setSubmitError(null);
        try {
            const { images } = await prepareAttachmentsForSave(attachments);
            const community = communityId ? getCommunityById(communityId) : undefined;
            const currentUser = useAuthStore.getState().user;

            const baseTags = Array.isArray(tags) ? [...tags] : [];
            const hasSpoilerTag = baseTags.some((tag) => tag.toLowerCase() === "spoiler");
            const hasNsfwTag = baseTags.some((tag) => tag.toLowerCase() === "nsfw");
            const finalTags = [
                ...baseTags,
                ...(isSpoiler && !hasSpoilerTag ? ["spoiler"] : []),
                ...(isNsfw && !hasNsfwTag ? ["nsfw"] : []),
            ];

            const newPost: PostDataWithSettings = {
                id: Date.now(),
                type,
                author: currentAuthor,
                authorAvatar: currentUser?.avatarUrl || currentUser?.avatar_url || "",
                community: community ? {
                    id: community.id,
                    name: community.name,
                    logo: community.logo,
                    backdrop: community.backdrop,
                } : undefined,
                communityId,
                communityName: community?.name,
                gameTag: community?.name ?? "General",
                timeAgo: t('feed.justNow'),
                title: title || content.slice(0, 80) + (content.length > 80 ? "..." : ""),
                content,
                linkUrl: type === "link" ? linkUrl : null,
                poll:
                    type === "poll" && poll
                        ? {
                              allowMultiple: Boolean(poll.allowMultiple),
                              expiresAt:
                                  typeof poll.durationHours === "number"
                                      ? new Date(Date.now() + poll.durationHours * 3600_000).toISOString()
                                      : null,
                              isExpired: false,
                              totalVoters: 0,
                              userVotedOptionIds: [],
                              options: poll.options.map((label, idx) => ({
                                  id: `tmp-${idx}`,
                                  label,
                                  position: idx,
                                  votesCount: 0,
                              })),
                          }
                        : null,
                images: images.length > 0 ? images : undefined,
                tags: finalTags,
                likes: 0,
                upvotes: 0,
                downvotes: 0,
                score: 0,
                comments: 0,
                privacy,
                allowComments,
                pinned,
                isSpoiler,
                isNsfw,
            };

            // Post via TanStack Mutation to backend if communityId is available
            if (communityId) {
                const created = await createPostMutation.mutateAsync({
                    communityId: String(communityId),
                    type,
                    title: title || undefined,
                    content,
                    ...(type === "link" && linkUrl ? { linkUrl } : {}),
                    ...(type === "poll" && poll ? { poll } : {}),
                    images: images.length > 0 ? images : undefined,
                    tags: finalTags,
                    allowComments,
                });
                if (created) {
                    if (pinned) {
                        try {
                            await postsApi.pinPost(created.id);
                        } catch {
                            // Ignore pin failure if user lacks permission
                        }
                    }
                    addPost({
                        ...mapPostDtoToPostData(created),
                        pinned: pinned ? true : created.pinned,
                        communityId: created.communityId ?? communityId,
                    } as PostDataWithSettings);
                    return;
                }
            }

            addPost(newPost);
        } catch (err) {
            const msg = err instanceof Error && err.message ? err.message : t('feed.postSubmitError');
            setSubmitError(msg);
            toast.error(msg);
            throw err;
        }
    }, [addPost, createPostMutation, currentAuthor, getCommunityById, t]);

    const handleEditPost = useCallback((id: string | number, data: Partial<PostData>) => {
        updatePost(id, {
            ...data,
            ...(data.title !== undefined
                ? { title: data.title || (data.content ? data.content.slice(0, 80) + (data.content.length > 80 ? "..." : "") : "") }
                : {}),
        });
    }, [updatePost]);

    const handleUnfollowAuthor = useCallback((author: string) => {
        setHiddenAuthors((prev) => [...prev, author]);
    }, []);

    // Flatten remote posts across all loaded pages
    const infinitePages = infinitePostsData?.pages;
    const remotePosts = useMemo(() => {
        if (!infinitePages) return [];
        return infinitePages.flatMap((page) => extractPostList(page));
    }, [infinitePages]);

    // Track locally created posts that may not be in remote response yet
    const localPendingPosts = useMemo(() => {
        const remoteIds = new Set(remotePosts.map((p) => String(p.id)));
        return posts.filter((p) => {
            const authorName = typeof p.author === "string" ? p.author : (p.author?.name || p.author?.username || "");
            return authorName === currentAuthor && !remoteIds.has(String(p.id));
        });
    }, [posts, remotePosts, currentAuthor]);

    // Merge remote posts (Single Source of Truth from TanStack Query) with lightweight local overrides
    const mergedPosts = useMemo(() => {
        const storeMap = new Map(posts.map((p) => [String(p.id), p]));
        const mappedRemote: PostDataWithSettings[] = remotePosts.map((dto) => {
            const key = String(dto.id);
            const base = {
                ...mapPostDtoToPostData(dto),
                communityId: dto.communityId,
            } as PostDataWithSettings;
            const local = storeMap.get(key);
            const patch = postOverrides[key];
            if (!local && !patch) return base;
            return { ...base, ...(local || {}), ...(patch || {}) } as PostDataWithSettings;
        });
        return [...localPendingPosts, ...mappedRemote];
    }, [localPendingPosts, remotePosts, posts, postOverrides]);

    const displayedPosts = useMemo(() => {
        const seenIds = new Set<string>();

        const filtered = mergedPosts.filter((p) => {
            const idStr = String(p.id);
            if (seenIds.has(idStr) || deletedIds.has(idStr)) return false;
            seenIds.add(idStr);

            const authorName = typeof p.author === "string" ? p.author : (p.author?.name || p.author?.username || "");
            if (hiddenAuthors.includes(authorName)) return false;

            return true;
        });

        return weightedShuffleByScore(filtered, activeSeed);
    }, [mergedPosts, deletedIds, hiddenAuthors, activeSeed]);

    const registerPostIds = useFeedNavigationStore((state) => state.registerPostIds);
    useEffect(() => {
        registerPostIds(displayedPosts.map((p) => p.id));
    }, [displayedPosts, registerPostIds]);

    // Infinite Scroll IntersectionObserver
    useEffect(() => {
        if (!hasNextPage || isFetchingNextPage) return;
        const el = sentinelRef.current;
        if (!el) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
                    void fetchNextPage();
                }
            },
            { rootMargin: "300px 0px", threshold: 0.1 }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

    return (
        <div className="w-full max-w-[680px] mx-auto flex flex-col gap-3">
            <h1 className="sr-only">{t("common.home", { defaultValue: "Home Feed" })}</h1>
            {/* Submit Error Banner */}
            {submitError && (
                <div className="w-full flex items-center justify-between gap-3 p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs font-semibold text-rose-500 animate-fade-in">
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{submitError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setSubmitError(null)}
                        aria-label={t('common.close', { defaultValue: 'Close' })}
                        className="hover:opacity-80 p-1 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                        <X weight="bold" className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Creation Area */}
            {isLoggedIn && (
                <div className="flex flex-col mb-1 sm:mb-2">
                    <CreatePostBox
                        onPostCreated={handleCreatePost}
                    />
                </div>
            )}

            {/* Error State Display */}
            {(isPostsQueryError || hasError) ? (
                <ErrorState
                    variant="rose"
                    message={t('feed.feedLoadError')}
                    retryLabel={t('feed.retry')}
                    onRetry={() => {
                        setHasError(false);
                        void refetchPosts();
                    }}
                />
            ) : (isPostsLoading && displayedPosts.length === 0) ? (
                /* Facebook-style Skeleton Loading (approx 3 items) */
                <FeedListSkeleton count={3} />
            ) : displayedPosts.length > 0 ? (
                /* Posts Feed */
                <>
                    <div className="flex flex-col gap-3 dark:gap-0">
                        {displayedPosts.map((post, index) => (
                            <div key={post.id} className="flex flex-col">
                                {index > 0 && <div className="hidden dark:block w-full h-px bg-divider-primary my-1" />}
                                <Post
                                    post={post}
                                    onDelete={handleDeletePost}
                                    onEdit={handleEditPost}
                                    onUnfollowAuthor={handleUnfollowAuthor}
                                />
                            </div>
                        ))}
                    </div>

                    {/* Infinite Scroll Sentinel / Load More */}
                    <LoadMoreFooter
                        sentinelRef={sentinelRef}
                        hasMore={Boolean(hasNextPage)}
                        isLoading={isFetchingNextPage}
                        onLoadMore={() => void fetchNextPage()}
                        loadMoreLabel={t('feed.loadMore')}
                        loadingLabel={t('feed.loadingMore')}
                        endLabel={!hasNextPage && !isPostsLoading && displayedPosts.length > 0 ? t('feed.allLoaded') : undefined}
                        className="w-full py-4"
                    />
                </>
            ) : (
                /* Empty Feed State for Joined Communities (Border-free) */
                <EmptyState
                    variant="plain"
                    className="py-12 px-6"
                    icon={joinedCommunities.length === 0 ? <Compass /> : <Inbox />}
                    title={
                        joinedCommunities.length === 0
                            ? t('feed.noCommunitiesJoinedTitle', { defaultValue: 'No communities joined yet' })
                            : t('feed.noPostsInFeedTitle', { defaultValue: 'No recent posts from your communities' })
                    }
                    description={
                        joinedCommunities.length === 0
                            ? t('feed.noCommunitiesJoinedDesc', { defaultValue: 'Your home feed delivers discussions and guides from the game communities you follow. Explore and join communities to get started!' })
                            : t('feed.noPostsFeedDesc', { defaultValue: 'Be the first to start the conversation or check back soon.' })
                    }
                    action={
                        <button
                            type="button"
                            onClick={() => navigate({ to: "/community" })}
                            className="px-4 py-1.5 rounded bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-2"
                        >
                            <Compass className="w-4 h-4" />
                            <span>{t('feed.exploreCommunities', { defaultValue: 'Explore Communities' })}</span>
                        </button>
                    }
                />
            )}
        </div>
    );
}
