import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PostHeader } from "./post/PostHeader";
import { PostTitle } from "./post/PostTitle";
import { PostMedia } from "./post/PostMedia";
import { PostActions } from "./post/PostActions";
import { FeedListSkeleton, PostSkeleton } from "./PostSkeleton";
import { COMMENT_MIN_LENGTH, CommentComposer } from "./comments/CommentComposer";
import { CommentItem } from "./comments/CommentItem";
import { usePostsStore } from "../store/usePostsStore";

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
        expect(postSkelHtml).toContain("ml-auto");
        expect(postSkelHtml).toContain("animation-delay:-450ms");
        expect(postSkelHtml).toContain("animation-delay:-900ms");

        const feedSkelHtml = renderToStaticMarkup(<FeedListSkeleton count={2} />);
        expect(feedSkelHtml).toContain("bg-divider-primary");
        expect(feedSkelHtml).toContain("h-48 sm:h-60");
    });
});
