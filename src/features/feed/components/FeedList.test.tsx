import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FeedList } from "./FeedList";

let mockAuthUser: { id: string; username: string; name: string; email: string } | null = null;

vi.mock("@/features/auth/store/useAuthStore", () => ({
    useAuthStore: (selector: (state: { user: typeof mockAuthUser }) => unknown) =>
        selector({ user: mockAuthUser }),
}));

const mockUseInfinitePostsQuery = vi.fn();

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
    Link: ({ children, ...props }: { children: React.ReactNode }) => <a {...props}>{children}</a>,
}));

vi.mock("@/shared/api/useQueries", () => ({
    useInfinitePostsQuery: (params: unknown) => mockUseInfinitePostsQuery(params),
    useCreatePostMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("./CreatePostBox", () => ({
    CreatePostBox: () => <div data-testid="create-post-box" />,
}));

vi.mock("@/features/post", async (importOriginal) => {
    const actual = await importOriginal<typeof import("@/features/post")>();
    return {
        ...actual,
        getCurrentAuthor: () => "Tester",
        Post: ({ post }: { post: { id: string | number; title?: string } }) => (
            <article data-post-id={String(post.id)}>{post.title || String(post.id)}</article>
        ),
    };
});

describe("FeedList tabs", () => {
    beforeEach(() => {
        mockAuthUser = null;
        mockUseInfinitePostsQuery.mockReset();
        mockUseInfinitePostsQuery.mockReturnValue({
            data: {
                pages: [
                    {
                        data: [
                            { id: "10", title: "Post A", content: "Hello world A", createdAt: "2026-12-24T10:00:00Z" },
                            { id: "11", title: "Post B", content: "Hello world B", createdAt: "2026-12-24T09:00:00Z" },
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
        });
    });

    it("renders unified feed without Discover/Following tabs for guests", () => {
        mockAuthUser = null;
        const html = renderToStaticMarkup(<FeedList />);

        expect(mockUseInfinitePostsQuery).toHaveBeenCalledWith({});
        expect(html).not.toContain('role="tablist"');
        expect(html).not.toContain("Discover");
        expect(html).not.toContain("Following");
        expect(html).toContain("Post A");
        expect(html).toContain("Post B");
    });

    it("renders unified feed without Discover/Following tabs for authenticated users", () => {
        mockAuthUser = {
            id: "u-1",
            username: "tester",
            name: "Tester",
            email: "t@ludon.games",
        };
        const html = renderToStaticMarkup(<FeedList />);

        expect(mockUseInfinitePostsQuery).toHaveBeenCalledWith({});
        expect(html).not.toContain('role="tablist"');
        expect(html).not.toContain("Discover");
        expect(html).not.toContain("Following");
        expect(html).toContain("Post A");
        expect(html).toContain("Post B");
    });
});
