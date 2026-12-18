import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { RightBar } from "./RightBar";
import { extractTrendingPosts } from "./rightBarUtils";

const trendingQuerySpy = vi.fn();

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
    Link: ({
        children,
        to,
        ...props
    }: {
        children: ReactNode;
        to?: string;
        [key: string]: unknown;
    }) => (
        <a href={typeof to === "string" ? to : "#"} {...props}>
            {children}
        </a>
    ),
}));

vi.mock("@/shared/hooks/useTranslate", () => ({
    useTranslation: () => ({
        t: (key: string, opts?: Record<string, unknown>) =>
            typeof opts?.defaultValue === "string" ? opts.defaultValue : key,
    }),
}));

vi.mock("@/features/auth", () => ({
    useAuthStore: (selector: (s: { user: null }) => unknown) => selector({ user: null }),
}));

vi.mock("@/features/messages/store/useMessagesStore", () => ({
    useMessagesStore: (
        selector: (s: {
            onlineUserIds: Record<string, boolean>;
            mergeOnlineUsers: () => void;
        }) => unknown,
    ) => selector({ onlineUserIds: {}, mergeOnlineUsers: vi.fn() }),
}));

vi.mock("@/shared/api/useQueries", () => ({
    useFriendsQuery: () => ({
        data: [],
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
    }),
    useTrendingPostsQuery: (params: unknown, options: unknown) => {
        trendingQuerySpy(params, options);
        return {
            data: [
                {
                    id: "p1",
                    authorId: "u1",
                    communityId: "c1",
                    type: "poll",
                    title: "Best Souls boss ever?",
                    content: "Vote below",
                    gameTag: "Elden Ring",
                    community: {
                        id: "c1",
                        name: "Soulsborne",
                        logo: "https://cdn.example.com/souls.png",
                    },
                    upvotes: 20,
                    downvotes: 2,
                    commentsCount: 14,
                    poll: {
                        allowMultiple: false,
                        expiresAt: null,
                        isExpired: false,
                        totalVoters: 42,
                        userVotedOptionIds: [],
                        options: [],
                    },
                    createdAt: "2026-12-15T00:00:00Z",
                    updatedAt: "2026-12-15T00:00:00Z",
                },
                {
                    id: "p2",
                    authorId: "u2",
                    communityId: "c2",
                    type: "link",
                    title: "Patch 1.2 notes",
                    content: "Notes",
                    community: { id: "c2", name: "CS2 Hub" },
                    score: 9,
                    commentsCount: 3,
                    createdAt: "2026-12-15T00:00:00Z",
                    updatedAt: "2026-12-15T00:00:00Z",
                },
                {
                    id: "p3",
                    authorId: "u3",
                    communityId: "c3",
                    type: "standard",
                    title: "Looking for duo tonight",
                    content: "Rank gold+",
                    gameTag: "Valorant",
                    upvotes: 5,
                    downvotes: 0,
                    commentsCount: 2,
                    createdAt: "2026-12-15T00:00:00Z",
                    updatedAt: "2026-12-15T00:00:00Z",
                },
                {
                    id: "p4",
                    authorId: "u4",
                    communityId: "c4",
                    type: "standard",
                    title: "Fourth trending post",
                    content: "Should never render",
                    gameTag: "Hades II",
                    upvotes: 4,
                    downvotes: 0,
                    commentsCount: 1,
                    createdAt: "2026-12-15T00:00:00Z",
                    updatedAt: "2026-12-15T00:00:00Z",
                },
            ],
            isLoading: false,
            isError: false,
            refetch: vi.fn(),
        };
    },
}));

describe("rightBarUtils", () => {
    it("extracts trending posts from wrapped responses with vote, logo, and poll metadata", () => {
        const result = extractTrendingPosts(
            {
                data: [
                    {
                        id: "10",
                        content: "Short body fallback",
                        upvotes: 11,
                        downvotes: 3,
                        commentsCount: 4,
                        type: "poll",
                        community: {
                            id: "c1",
                            name: "IndieVN",
                            logo: "https://cdn.example.com/logo.png",
                        },
                        poll: { totalVoters: 19 },
                    },
                ],
            },
            "Untitled",
            "General",
        );

        expect(result).toEqual([
            {
                id: "10",
                postId: "10",
                number: "01",
                title: "Short body fallback",
                game: "IndieVN",
                replies: 4,
                votes: 8,
                communityLogo: "https://cdn.example.com/logo.png",
                authorAvatar: null,
                postType: "poll",
                totalVoters: 19,
            },
        ]);
    });
});

describe("RightBar", () => {
    it("queries limit 3 and renders TabBar timeframe with 3 rich cards and no trending tags", () => {
        trendingQuerySpy.mockClear();
        const html = renderToStaticMarkup(<RightBar />);

        expect(trendingQuerySpy).toHaveBeenCalledWith(
            { limit: 3, days: 30 },
            { enabled: true },
        );

        // Shared TabBar timeframe controls
        expect(html).toContain('role="tablist"');
        expect(html).toContain('role="tab"');
        expect(html).toContain("1D");
        expect(html).toContain("1W");
        expect(html).toContain("1M");

        // Exactly 3 trending posts with softer pastel circle (1), square (2), triangle (3) & dark numbers
        expect(html).toContain('data-rank-shape="circle"');
        expect(html).toContain('data-rank-shape="square"');
        expect(html).toContain('data-rank-shape="triangle"');
        expect(html).toContain("fill-rose-300/90");
        expect(html).toContain("fill-sky-300/90");
        expect(html).toContain("fill-emerald-300/90");
        expect(html).toContain("text-slate-950");
        expect(html).not.toContain("stroke-width");
        expect(html).not.toContain("group-hover:text-primary");
        expect(html).toContain("Best Souls boss ever?");
        expect(html).toContain("https://cdn.example.com/souls.png");
        expect(html).toContain("42");
        expect(html).toContain("18");
        expect(html).toContain("Link");
        expect(html).not.toContain("Fourth trending post");
        expect(html).not.toContain("View more");
        expect(html).not.toContain("Trending Tags");
    });
});
