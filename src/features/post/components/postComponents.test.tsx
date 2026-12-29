import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PostHeader } from "./post/PostHeader";
import { PostTitle } from "./post/PostTitle";
import { PostContent } from "./post/PostContent";
import { PostTags } from "./post/PostTags";
import { PostMedia } from "./post/PostMedia";
import { PostActions } from "./post/PostActions";
import { PostPoll } from "./post/PostPoll";
import { PostLinkEmbed } from "./post/PostLinkEmbed";
import { EditPostModal } from "./EditPostModal";
import { PollBuilderSection } from "@/features/feed/components/create-post/PollBuilderSection";
import { FeedListSkeleton, PostSkeleton } from "./PostSkeleton";
import { COMMENT_MIN_LENGTH, CommentComposer } from "./comments/CommentComposer";
import { CommentItem } from "./comments/CommentItem";
import { CommentSection } from "./CommentSection";
import { usePostsStore } from "../store/usePostsStore";
import {
    getVoteErrorMessage,
    isDownvoteFrictionExempt,
} from "../helpers/voteFeedback";
import { ApiError } from "@/shared/api/client";

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
    Link: ({ children, ...props }: { children: React.ReactNode }) => <a {...props}>{children}</a>,
}));

vi.mock("@/shared/api/useQueries", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@/shared/api/useQueries")>();
    return {
        ...actual,
        useReplyCommentsQuery: () => ({
            data: undefined,
            isLoading: false,
            isFetching: false,
        }),
        useInfiniteReplyCommentsQuery: () => ({
            data: undefined,
            fetchNextPage: vi.fn(),
            hasNextPage: false,
            isFetchingNextPage: false,
            isLoading: false,
            isFetching: false,
        }),
        useInfiniteCommentsQuery: () => ({
            data: {
                pages: [
                    {
                        data: [
                            {
                                id: "c-existing",
                                postId: "post-locked-1",
                                content: "Existing comment stays visible",
                                createdAt: "2026-12-15T00:00:00.000Z",
                                upvotes: 1,
                                downvotes: 0,
                                replyCount: 0,
                                user: { id: "u-2", username: "player", name: "Player" },
                            },
                        ],
                    },
                ],
            },
            fetchNextPage: vi.fn(),
            hasNextPage: false,
            isFetchingNextPage: false,
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
        }),
        useCreateCommentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
        useDeleteCommentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
        useUpdateCommentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
        useMyCredibilityQuery: () => ({ data: undefined, isLoading: false }),
    };
});

const mockT = (key: string, opts?: Record<string, unknown>) => {
    if (key === "post.viewImage" && opts?.index) {
        return `Xem ảnh ${String(opts.index)}`;
    }
    if (key === "comment.viewRepliesCount" && opts?.count) {
        return `Xem ${String(opts.count)} câu trả lời`;
    }
    if (opts && typeof opts.defaultValue === "string") {
        return opts.defaultValue;
    }
    return key;
};

describe("Post & Comment UI Components", () => {
    it("renders PostTitle as h1 in detail view and h2 with clamp in feed view", () => {
        const detailHtml = renderToStaticMarkup(<PostTitle title="Ace Clutch" isDetailView />);
        expect(detailHtml).toContain("<h1");
        expect(detailHtml).not.toContain("line-clamp-2");

        const feedHtml = renderToStaticMarkup(<PostTitle title="Ace Clutch" isDetailView={false} />);
        expect(feedHtml).toContain("<h2");
        expect(feedHtml).toContain("line-clamp-2");
    });

    it("hides pinned badge by default and renders it when showPinnedBadge is true", () => {
        const baseProps = {
            authorName: "PlayerOne",
            authorUsername: "playerone",
            postCommunity: { id: "c1", name: "CS2 VN", logo: "/logo.png" },
            timeAgo: "2h",
            timestamp: "2026-12-10T10:00:00.000Z",
            pinned: true,
            onAuthorClick: vi.fn(),
            isOwner: false,
            showActionMenu: false,
            setShowActionMenu: vi.fn(),
            setShowShareMenu: vi.fn(),
            handleEdit: vi.fn(),
            handleDelete: vi.fn(),
            handleReport: vi.fn(),
            t: mockT,
        };

        const defaultHtml = renderToStaticMarkup(<PostHeader {...baseProps} />);
        expect(defaultHtml).not.toContain("post.pinned");
        expect(defaultHtml).toContain("ring-border/60");
        expect(defaultHtml).not.toContain("ring-white/10");
        expect(defaultHtml).toContain("title=");

        const communityHtml = renderToStaticMarkup(<PostHeader {...baseProps} showPinnedBadge />);
        expect(communityHtml).toContain("post.pinned");
    });

    it("uses object-contain for single image in detail view and localized aria-label", () => {
        const detailHtml = renderToStaticMarkup(
            <PostMedia
                images={["/shot.png"]}
                isDetailView
                isRevealed
                onRevealWarning={vi.fn()}
                onImageClick={vi.fn()}
                t={mockT}
            />
        );
        expect(detailHtml).toContain("object-contain");
        expect(detailHtml).toContain('aria-label="Xem ảnh 1"');

        const feedHtml = renderToStaticMarkup(
            <PostMedia
                images={["/shot.png"]}
                isDetailView={false}
                isRevealed
                onRevealWarning={vi.fn()}
                onImageClick={vi.fn()}
                t={mockT}
            />
        );
        expect(feedHtml).toContain("object-cover");
    });

    it("includes aria-pressed states on PostActions vote and bookmark buttons", () => {
        const html = renderToStaticMarkup(
            <PostActions
                score={12}
                isLiked
                isDownvoted={false}
                onLike={vi.fn()}
                onDownvote={vi.fn()}
                commentsCount={4}
                onCommentClick={vi.fn()}
                showShareMenu={false}
                setShowShareMenu={vi.fn()}
                handleCopyLink={vi.fn()}
                handleShareX={vi.fn()}
                handleShareFacebook={vi.fn()}
                linkCopied={false}
                bookmarked
                onToggleBookmark={vi.fn()}
                isDetailView
                t={mockT}
            />
        );

        expect(html).toContain('aria-pressed="true"');
        expect(html).toContain('aria-pressed="false"');
        expect(html).toContain('data-vote-state="up"');
    });

    it("renders muted inline PostTags and 3-line truncated PostContent with natural See more trigger", () => {
        const tagsHtml = renderToStaticMarkup(<PostTags tags={["pantheon-5", "charms"]} />);
        expect(tagsHtml).toContain('data-post-tags="true"');
        expect(tagsHtml).toContain("text-text-muted/85 hover:text-primary");
        expect(tagsHtml).toContain("#pantheon-5");

        const longBody =
            "First line of the Hallownest run breakdown describing charm synergies.\n" +
            "Second line explaining why Steady Body makes Markoth much easier to control.\n" +
            "Third line covering the Absolute Radiance climb timing.\n" +
            "Fourth line that should trigger truncation.";
        const contentHtml = renderToStaticMarkup(
            <PostContent content={longBody} isExpanded={false} onExpand={vi.fn()} />
        );
        expect(contentHtml).toContain("leading-[1.58]");
        expect(contentHtml).toContain("…");
        expect(contentHtml).toContain(">See more</button>");
        expect(contentHtml).not.toContain("... See more");
    });

    it("aligns CommentComposer minimum length to 1 and exposes main composer attributes", () => {
        expect(COMMENT_MIN_LENGTH).toBe(1);

        const html = renderToStaticMarkup(
            <CommentComposer
                value="GG"
                onChange={vi.fn()}
                onSubmit={vi.fn()}
                placeholder="Write comment..."
                submitLabel="Reply"
                rows={2}
                isMainComposer
                imageAttachment={{
                    previewUrl: null,
                    error: null,
                    inputRef: { current: null },
                    openPicker: vi.fn(),
                    handleSelect: vi.fn(),
                    clear: vi.fn(),
                    toDataUrl: vi.fn(),
                    uploadForPost: vi.fn(),
                }}
            />
        );

        expect(html).toContain('data-main-comment-input="true"');
        expect(html).toContain('rows="2"');
        expect(html).not.toContain('disabled=""');
        expect(html).toContain("bg-primary text-white");
    });

    it("renders accessible author button and collapsed reply prompt for unfetched depth-1 replies", () => {
        const html = renderToStaticMarkup(
            <CommentItem
                postId="post-1"
                depth={1}
                isLoggedIn
                comment={{
                    id: "c-1",
                    postId: "post-1",
                    author: "Teammate",
                    authorAvatar: "",
                    content: "Nice play!",
                    timeAgo: "1h",
                    upvotes: 3,
                    downvotes: 0,
                    likes: 3,
                    userVote: 1,
                    replyCount: 3,
                }}
                onAddReply={vi.fn()}
            />
        );

        expect(html).toContain("<button");
        expect(html).toContain('aria-pressed="true"');
        expect(html).toContain("3");
        expect(html).toContain("rounded-bl-[12px]");
        expect(html).not.toContain("comment.hideReplies");
    });

    it("keeps getPostById referentially stable after updatePost to avoid useSyncExternalStore loops", () => {
        usePostsStore.setState({ posts: [], overrides: {} });
        usePostsStore.getState().addPost({
            id: "post-42",
            title: "Test Post",
            privacy: "public",
            author: "Alex",
            authorAvatar: "",
            content: "Hello",
            timeAgo: "1m",
            likes: 0,
            comments: 0,
            commentsCount: 0,
            tags: [],
        });

        usePostsStore.getState().updatePost("post-42", { commentsCount: 1, comments: 1 });
        const firstRead = usePostsStore.getState().getPostById("post-42");
        const secondRead = usePostsStore.getState().getPostById("post-42");

        expect(firstRead?.commentsCount).toBe(1);
        expect(firstRead).toBe(secondRead);
    });

    it("renders PostSkeleton and FeedListSkeleton matching Post card surface, footer alignment, and staggered pulse", () => {
        const postSkelHtml = renderToStaticMarkup(<PostSkeleton />);
        expect(postSkelHtml).toContain("bg-surface border border-border/80 rounded-2xl dark:bg-transparent");
        expect(postSkelHtml).toContain("dark:shadow-none");
        expect(postSkelHtml).toContain("ml-auto");
        expect(postSkelHtml).toContain("animation-delay:-450ms");
        expect(postSkelHtml).toContain("animation-delay:-900ms");

        const feedSkelHtml = renderToStaticMarkup(<FeedListSkeleton count={2} />);
        expect(feedSkelHtml).toContain("bg-divider-primary");
        expect(feedSkelHtml).toContain("h-48 sm:h-60");
    });

    it("renders voter counts on multi-choice polls (no %), percentages on single-choice polls, merged title, and up to 3 option avatars", () => {
        const queryClient = new QueryClient();
        const votedHtml = renderToStaticMarkup(
            <QueryClientProvider client={queryClient}>
                <PostPoll
                    postId="post-poll-1"
                    title="Best Ranked Mode?"
                    poll={{
                        allowMultiple: true,
                        expiresAt: null,
                        isExpired: false,
                        totalVoters: 4,
                        userVotedOptionIds: ["opt-1"],
                        options: [
                            {
                                id: "opt-1",
                                label: "Ranked",
                                position: 0,
                                votesCount: 3,
                                recentVoterAvatars: [
                                    "https://cdn.example.com/u1.png",
                                    null,
                                    "https://cdn.example.com/u3.png",
                                    "https://cdn.example.com/u4-should-cap.png",
                                ],
                            },
                            {
                                id: "opt-2",
                                label: "Arena",
                                position: 1,
                                votesCount: 1,
                                recentVoterAvatars: ["https://cdn.example.com/u2.png"],
                            },
                        ],
                    }}
                />
            </QueryClientProvider>
        );
        expect(votedHtml).toContain("<h2");
        expect(votedHtml).toContain("text-left");
        expect(votedHtml).toContain("Best Ranked Mode?");
        expect(votedHtml).not.toContain("border-border/75 bg-surface-hover/25");
        expect(votedHtml).toContain("flex w-full flex-col");
        expect(votedHtml).toContain("rounded-full");
        expect(votedHtml).toContain("w-4 h-4");
        expect(votedHtml).not.toContain("bg-primary/[0.14]");
        expect(votedHtml).toContain("bg-primary/[0.15]");
        expect(votedHtml).toContain("bg-surface-inner/85");
        expect(votedHtml).toContain("w-[22px] h-[22px]");
        expect(votedHtml).toContain("relative z-30");
        expect(votedHtml).not.toContain("ring-1");
        expect(votedHtml).toContain("https://cdn.example.com/u1.png");
        expect(votedHtml).toContain("/avatar_default.png");
        expect(votedHtml).toContain("https://cdn.example.com/u3.png");
        expect(votedHtml).not.toContain("https://cdn.example.com/u4-should-cap.png");
        expect(votedHtml).toContain("https://cdn.example.com/u2.png");
        expect(votedHtml).toContain("Ranked");
        expect(votedHtml).toContain("Arena");
        expect(votedHtml).toContain('aria-pressed="true"');
        expect(votedHtml).toContain(">3 votes<");
        expect(votedHtml).toContain(">1 votes<");
        expect(votedHtml).not.toContain(">75%<");
        expect(votedHtml).not.toContain(">25%<");

        const expiredHtml = renderToStaticMarkup(
            <QueryClientProvider client={queryClient}>
                <PostPoll
                    postId="post-poll-2"
                    title="Next Patch Focus?"
                    isDetailView
                    poll={{
                        allowMultiple: false,
                        expiresAt: "2025-01-01T00:00:00.000Z",
                        isExpired: true,
                        totalVoters: 10,
                        userVotedOptionIds: [],
                        options: [
                            { id: "opt-a", label: "Patch A", position: 0, votesCount: 7 },
                            { id: "opt-b", label: "Patch B", position: 1, votesCount: 3 },
                        ],
                    }}
                />
            </QueryClientProvider>
        );
        expect(expiredHtml).toContain("<h1");
        expect(expiredHtml).toContain("Next Patch Focus?");
        expect(expiredHtml).toContain("disabled");
        expect(expiredHtml).toContain("70%");
    });

    it("renders PostLinkEmbed lazily for YouTube (thumbnail before iframe) and safe card for external URLs", () => {
        const ytHtml = renderToStaticMarkup(
            <PostLinkEmbed url="https://www.youtube.com/watch?v=dQw4w9WgXcQ" />
        );
        expect(ytHtml).toContain("i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
        expect(ytHtml).not.toContain("<iframe");
        expect(ytHtml).toContain("YouTube");

        const extHtml = renderToStaticMarkup(
            <PostLinkEmbed url="https://store.steampowered.com/app/730" />
        );
        expect(extHtml).toContain("store.steampowered.com");
        expect(extHtml).toContain('rel="noopener noreferrer"');
        expect(extHtml).not.toContain("<iframe");
    });

    it("renders PollBuilderSection inputs and duration options", () => {
        const html = renderToStaticMarkup(
            <PollBuilderSection
                options={["Yes", "No"]}
                onOptionsChange={vi.fn()}
                allowMultiple={false}
                onAllowMultipleChange={vi.fn()}
                durationHours={72}
                onDurationHoursChange={vi.fn()}
            />
        );
        expect(html).toContain("2/6");
        expect(html).toContain('value="Yes"');
        expect(html).toContain('value="No"');
    });

    it("renders compact disabled comments banner and keeps existing comments visible when comments are turned off", () => {
        usePostsStore.setState({ posts: [], overrides: {} });
        usePostsStore.getState().addPost({
            id: "post-locked-1",
            title: "Locked Discussion",
            content: "Please check pinned notes.",
            privacy: "public",
            author: "Mod",
            authorAvatar: "",
            timeAgo: "1h",
            likes: 0,
            comments: 1,
            commentsCount: 1,
            tags: [],
            allowComments: false,
        });

        const queryClient = new QueryClient();
        const html = renderToStaticMarkup(
            <QueryClientProvider client={queryClient}>
                <CommentSection postId="post-locked-1" allowComments={false} />
            </QueryClientProvider>
        );
        expect(html).toContain('role="status"');
        expect(html).toContain("Comments are turned off");
        expect(html).toContain("Existing comment stays visible");
        expect(html).not.toContain("No comments yet");
    });

    it("allows saving a link post in EditPostModal without a title while keeping poll titles required", () => {
        const linkHtml = renderToStaticMarkup(
            <EditPostModal
                postType="link"
                initialLinkUrl="https://youtu.be/dQw4w9WgXcQ"
                initialTitle=""
                initialContent="https://youtu.be/dQw4w9WgXcQ"
                onClose={vi.fn()}
                onSave={vi.fn()}
            />
        );
        expect(linkHtml).not.toContain("Title is required for this post type.");
        expect(linkHtml).not.toContain("Vui lòng nhập tiêu đề cho loại bài viết này.");
        expect(linkHtml).toContain("https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");

        const pollHtml = renderToStaticMarkup(
            <EditPostModal
                postType="poll"
                initialTitle=""
                initialContent=""
                onClose={vi.fn()}
                onSave={vi.fn()}
            />
        );
        expect(pollHtml).toContain("disabled");
    });

    it("renders AvatarLevelRing on PostHeader author avatar and Brigade Shield banner when provided", () => {
        const baseProps = {
            authorName: "VeteranPlayer",
            authorUsername: "veteran",
            authorRankLevel: 7,
            authorDttBalance: 64200,
            isShielded: true,
            timeAgo: "1h",
            onAuthorClick: vi.fn(),
            isOwner: false,
            showActionMenu: false,
            setShowActionMenu: vi.fn(),
            setShowShareMenu: vi.fn(),
            handleEdit: vi.fn(),
            handleDelete: vi.fn(),
            handleReport: vi.fn(),
            t: mockT,
        };

        const html = renderToStaticMarkup(<PostHeader {...baseProps} />);
        expect(html).toContain('role="progressbar"');
        expect(html).toContain('data-hud-tier="4"');
        expect(html).toContain('aria-valuenow="10"');
        expect(html).toContain('title="Rank 7: Authority"');
        expect(html).toContain(">7<");
        expect(html).not.toContain(">Authority<");
        expect(html).toContain("profile.credibility.shield.shieldedNoticeTitle");
        expect(html).toContain("profile.credibility.shield.shieldedPostNotice");

        const maxRankHtml = renderToStaticMarkup(
            <PostHeader
                {...baseProps}
                isShielded={false}
                authorRankLevel={10}
                authorDttBalance={undefined}
            />
        );
        expect(maxRankHtml).toContain('data-hud-tier="5"');
        expect(maxRankHtml).toContain('aria-valuenow="100"');
        expect(maxRankHtml).toContain(">10<");

        const unshieldedHtml = renderToStaticMarkup(
            <PostHeader {...baseProps} isShielded={false} authorRankLevel={undefined} authorDttBalance={undefined} />
        );
        expect(unshieldedHtml).not.toContain("profile.credibility.shield.shieldedNoticeTitle");
        expect(unshieldedHtml).not.toContain('role="progressbar"');
        expect(unshieldedHtml).not.toContain("Rank 7: Authority");
    });

    it("renders AvatarLevelRing on CommentItem author avatar and shielded notice when provided", () => {
        const html = renderToStaticMarkup(
            <CommentItem
                postId="post-1"
                depth={0}
                isLoggedIn
                comment={{
                    id: "c-rank-1",
                    postId: "post-1",
                    author: "AnalystUser",
                    authorAvatar: "",
                    authorRankLevel: 6,
                    authorDttBalance: 33500,
                    isShielded: true,
                    content: "Well reasoned analysis.",
                    timeAgo: "10m",
                    upvotes: 5,
                    downvotes: 0,
                    likes: 5,
                    userVote: 0,
                    replyCount: 0,
                }}
                onAddReply={vi.fn()}
            />
        );

        expect(html).toContain('role="progressbar"');
        expect(html).toContain('data-hud-tier="3"');
        expect(html).toContain('title="Rank 6: Analyst"');
        expect(html).toContain(">6<");
        expect(html).toContain("w-9 h-9");
        expect(html).not.toContain(">Analyst<");
        expect(html).toContain('role="status"');
        expect(html).toContain("Brigade Shield");

        const replyHtml = renderToStaticMarkup(
            <CommentItem
                postId="post-1"
                depth={1}
                isLoggedIn
                comment={{
                    id: "c-rank-2",
                    postId: "post-1",
                    author: "MasterUser",
                    authorAvatar: "",
                    authorRankLevel: 10,
                    content: "Top reply.",
                    timeAgo: "5m",
                    upvotes: 2,
                    downvotes: 0,
                    likes: 2,
                    userVote: 0,
                    replyCount: 0,
                }}
                onAddReply={vi.fn()}
            />
        );

        expect(replyHtml).toContain("w-7 h-7");
        expect(replyHtml).toContain('data-hud-tier="5"');
        expect(replyHtml).toContain(">10<");
        expect(replyHtml).toContain('aria-valuenow="100"');

        const plainHtml = renderToStaticMarkup(
            <CommentItem
                postId="post-1"
                depth={0}
                isLoggedIn
                comment={{
                    id: "c-plain-1",
                    postId: "post-1",
                    author: "PlainUser",
                    authorAvatar: "",
                    content: "Plain comment.",
                    timeAgo: "1m",
                    upvotes: 0,
                    downvotes: 0,
                    likes: 0,
                    userVote: 0,
                    replyCount: 0,
                }}
                onAddReply={vi.fn()}
            />
        );

        expect(plainHtml).not.toContain('role="progressbar"');
    });

    it("keeps downvote friction warning in button title without rendering visible -1 DTT tag on PostActions", () => {
        const warnedHtml = renderToStaticMarkup(
            <PostActions
                score={5}
                isLiked={false}
                isDownvoted={false}
                onLike={vi.fn()}
                onDownvote={vi.fn()}
                commentsCount={2}
                onCommentClick={vi.fn()}
                showShareMenu={false}
                setShowShareMenu={vi.fn()}
                handleCopyLink={vi.fn()}
                handleShareX={vi.fn()}
                handleShareFacebook={vi.fn()}
                linkCopied={false}
                bookmarked={false}
                onToggleBookmark={vi.fn()}
                showDownvoteFrictionWarning
                isDetailView
                t={mockT}
            />
        );
        expect(warnedHtml).toContain("profile.credibility.voting.downvoteFrictionWarning");
        expect(warnedHtml).not.toContain("profile.credibility.voting.downvoteFrictionConfirm");

        const exemptHtml = renderToStaticMarkup(
            <PostActions
                score={5}
                isLiked={false}
                isDownvoted={false}
                onLike={vi.fn()}
                onDownvote={vi.fn()}
                commentsCount={2}
                onCommentClick={vi.fn()}
                showShareMenu={false}
                setShowShareMenu={vi.fn()}
                handleCopyLink={vi.fn()}
                handleShareX={vi.fn()}
                handleShareFacebook={vi.fn()}
                linkCopied={false}
                bookmarked={false}
                onToggleBookmark={vi.fn()}
                showDownvoteFrictionWarning={false}
                isDetailView
                t={mockT}
            />
        );
        expect(exemptHtml).not.toContain("profile.credibility.voting.downvoteFrictionWarning");
        expect(exemptHtml).not.toContain("profile.credibility.voting.downvoteFrictionConfirm");
    });

    it("maps 403/429 downvote gating error codes and checks Rank 7 / moderator friction exemption", () => {
        expect(
            getVoteErrorMessage(
                new ApiError("Need 500 DTT", 403, { errorCode: "DOWNVOTE_RANK_REQUIRED" }),
                mockT
            )
        ).toBe("profile.credibility.voting.errors.DOWNVOTE_RANK_REQUIRED");

        expect(
            getVoteErrorMessage(
                new ApiError("Too new", 403, { errorCode: "DOWNVOTE_ACCOUNT_TOO_NEW" }),
                mockT
            )
        ).toBe("profile.credibility.voting.errors.DOWNVOTE_ACCOUNT_TOO_NEW");

        expect(
            getVoteErrorMessage(
                new ApiError("Verify email", 403, { errorCode: "DOWNVOTE_EMAIL_UNVERIFIED" }),
                mockT
            )
        ).toBe("profile.credibility.voting.errors.DOWNVOTE_EMAIL_UNVERIFIED");

        expect(
            getVoteErrorMessage(
                new ApiError("Daily limit", 429, { errorCode: "DAILY_DOWNVOTE_LIMIT_REACHED" }),
                mockT
            )
        ).toBe("profile.credibility.voting.errors.DAILY_DOWNVOTE_LIMIT_REACHED");

        expect(
            getVoteErrorMessage(new ApiError("Too many requests", 429), mockT)
        ).toBe("profile.credibility.voting.errors.RATE_LIMIT_429");

        expect(
            isDownvoteFrictionExempt({
                currentRank: { rank: 6, slug: "analyst", nameEn: "Analyst", nameVi: "Nhà Phân Tích", minDtt: 32000, color: "#818CF8", bgColor: "", borderColor: "" },
                downvoteEligibility: {
                    hasMinDtt: true,
                    hasMinAccountAge: true,
                    hasVerifiedEmail: true,
                    eligible: true,
                    isFrictionExempt: false,
                    minDttRequired: 500,
                    minAccountAgeDays: 7,
                },
            })
        ).toBe(false);

        expect(
            isDownvoteFrictionExempt({
                currentRank: { rank: 7, slug: "authority", nameEn: "Authority", nameVi: "Thẩm Quyền", minDtt: 60000, color: "#A855F7", bgColor: "", borderColor: "" },
            })
        ).toBe(true);

        expect(isDownvoteFrictionExempt(null, true)).toBe(true);
    });
});
