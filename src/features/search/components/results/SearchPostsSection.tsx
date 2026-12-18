import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { UserAvatar } from "@/shared/components/ui/UserAvatar";
import { CaretUp as faCaretUp, Chat as faComment } from "@phosphor-icons/react";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import { parsePostLink, type PostData } from "@/features/post";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

interface SearchPostsSectionProps {
    posts: PostData[];
    showViewAll: boolean;
    totalPosts: number;
    onViewAll: () => void;
    onOpenPost: (postId: string | number) => void;
    t: TranslateFn;
}

export function SearchPostsSection({
    posts,
    showViewAll,
    totalPosts,
    onViewAll,
    onOpenPost,
    t,
}: SearchPostsSectionProps) {
    if (posts.length === 0) return null;

    return (
        <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    {t("search.postsTitle")}
                </h2>
                {showViewAll && (
                    <button
                        type="button"
                        onClick={onViewAll}
                        className="text-xs text-text-muted hover:text-text transition-colors cursor-pointer"
                    >
                        {t("search.viewAllWithCount", { count: totalPosts })}
                    </button>
                )}
            </div>

            <div className="flex flex-col gap-2">
                {posts.map((post) => {
                    const authorName =
                        typeof post.author === "string" ? post.author : post.author?.name || t("common.anonymous");
                    const authorAvatar =
                        typeof post.author === "object"
                            ? post.author?.avatarUrl || post.author?.avatar
                            : post.authorAvatar;
                    const score = (post.upvotes ?? post.likes ?? 0) - (post.downvotes ?? 0);
                    const commentsCount = post.commentsCount ?? post.comments ?? 0;

                    return (
                        <div
                            key={post.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => onOpenPost(post.id)}
                            onKeyDown={(e) => {
                                if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                                    e.preventDefault();
                                    onOpenPost(post.id);
                                }
                            }}
                            className="group flex flex-col p-4 rounded-xl bg-surface hover:bg-surface-hover transition-colors cursor-pointer gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                    <UserAvatar
                                        src={authorAvatar}
                                        name={authorName}
                                        className="w-6 h-6"
                                        textClassName="text-[10px]"
                                    />
                                    <span className="font-semibold text-text truncate">{authorName}</span>
                                    {post.community && (
                                        <>
                                            <span className="text-text-faint">
                                                {t("search.inCommunity")}
                                            </span>
                                            <span className="text-text-muted truncate">{post.community.name}</span>
                                        </>
                                    )}
                                </div>
                                <span className="text-[11px] text-text-faint">{formatTimeAgo(post.timeAgo, t)}</span>
                            </div>

                            {post.title && (
                                <h3 className="text-sm font-semibold text-text line-clamp-1">{post.title}</h3>
                            )}

                            {(() => {
                                const trimmedContent = post.content?.trim();
                                if (trimmedContent) {
                                    return (
                                        <p className="text-xs text-text-muted line-clamp-2 leading-relaxed">
                                            {trimmedContent}
                                        </p>
                                    );
                                }
                                if (post.type === "poll" && post.poll) {
                                    return (
                                        <p className="text-xs text-text-muted line-clamp-1 leading-relaxed">
                                            {t("search.pollSummary", {
                                                options: post.poll.options.length,
                                                votes: post.poll.totalVoters,
                                                defaultValue: `Poll · ${post.poll.options.length} options · ${post.poll.totalVoters} votes`,
                                            })}
                                        </p>
                                    );
                                }
                                if (post.type === "link" && post.linkUrl) {
                                    const parsed = parsePostLink(post.linkUrl);
                                    return (
                                        <p className="text-xs text-primary/90 line-clamp-1 leading-relaxed">
                                            {parsed ? parsed.hostname : post.linkUrl}
                                        </p>
                                    );
                                }
                                return null;
                            })()}

                            <div className="flex items-center justify-between text-xs text-text-faint pt-1">
                                <div className="flex items-center gap-3">
                                    <span className="flex items-center gap-1 text-text-muted">
                                        <FontAwesomeIcon icon={faCaretUp} className="text-xs" />
                                        <span className="text-[11px] font-semibold text-text">
                                            {score}
                                        </span>
                                    </span>
                                    <span className="flex items-center gap-1.5 text-text-muted">
                                        <FontAwesomeIcon icon={faComment} className="text-xs" />
                                        <span>{commentsCount}</span>
                                    </span>
                                </div>

                                {post.hashtags && post.hashtags.length > 0 && (
                                    <div className="flex items-center gap-2">
                                        {post.hashtags.slice(0, 3).map((h) => (
                                            <span key={h} className="text-[11px] font-mono text-text-faint">
                                                {h}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
