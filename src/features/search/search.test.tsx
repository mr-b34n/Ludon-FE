import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { mapUserProfileDtoToSearchUser, ApiError, searchApi } from "@/shared/api";
import { Route as SearchRoute } from "@/routes/_layout/search";
import { clearSearchCache, fetchSearchResults } from "./api/searchApi";
import { SearchGamesSection } from "./components/results/SearchGamesSection";
import { SearchUsersSection } from "./components/results/SearchUsersSection";
import { SearchCommunitiesSection } from "./components/results/SearchCommunitiesSection";
import { Pagination } from "@/shared/components/ui/Pagination";
import { translate } from "@/shared/hooks/useTranslate";

describe("Search feature regression fixes", () => {
    beforeEach(() => {
        clearSearchCache();
        vi.restoreAllMocks();
    });

    it("resolves URL tab param even when type is omitted and clamps size", () => {
        const validate = SearchRoute.options.validateSearch as (search: Record<string, unknown>) => {
            q: string;
            tab: string;
            type: string;
            page: number;
            size: number;
        };

        const fromTabOnly = validate({ q: "hades", tab: "games", page: "0", size: "500" });
        expect(fromTabOnly).toEqual({
            q: "hades",
            tab: "games",
            type: "games",
            page: 1,
            size: 50,
        });

        const fromAlias = validate({ q: "cs2", type: "profile", page: "3", size: "20" });
        expect(fromAlias).toEqual({
            q: "cs2",
            tab: "users",
            type: "users",
            page: 3,
            size: 20,
        });
    });

    it("maps user DTO without fabricating @gamer username and preserves friendship fields", () => {
        const mapped = mapUserProfileDtoToSearchUser({
            id: "u-1",
            name: "No Handle User",
            isPending: true,
            friendshipId: "f-99",
        });

        expect(mapped.username).toBe("");
        expect(mapped.isPending).toBe(true);
        expect(mapped.friendshipId).toBe("f-99");
    });

    it("returns error state on 429 rate-limit instead of silent empty fallback", async () => {
        vi.spyOn(searchApi, "search").mockRejectedValueOnce(new ApiError("Too Many Requests", 429));

        const res = await fetchSearchResults("hades", "all", 1, 10);
        expect(res.success).toBe(false);
        expect(res.errorStatus).toBe(429);
        expect(res.error).toBe("Too Many Requests");
    });

    it("renders SearchGamesSection with case-insensitive follow state and accessible controls", () => {
        const html = renderToStaticMarkup(
            <SearchGamesSection
                games={[
                    {
                        id: "g-1",
                        slug: "Hades-II",
                        name: "Hades II",
                        genres: ["Roguelike"],
                        screenshots: [],
                    },
                ]}
                followedSlugs={["hades-ii"]}
                showViewAll={false}
                totalGames={1}
                onViewAll={vi.fn()}
                onOpenGame={vi.fn()}
                onToggleFollow={vi.fn()}
                t={translate}
            />
        );

        expect(html).not.toContain('role="button"');
        expect(html).toContain('<button type="button" class="flex items-center gap-3 min-w-0 flex-1 text-left');
        expect(html).toContain(`aria-label="${translate("game.followed")}"`);
    });

    it("hides friend button on self card in SearchUsersSection", () => {
        const html = renderToStaticMarkup(
            <SearchUsersSection
                users={[
                    {
                        id: "me-1",
                        name: "Self User",
                        username: "@self",
                        avatar: "",
                        bio: "",
                        status: "online",
                    },
                    {
                        id: "other-2",
                        name: "Other User",
                        username: "",
                        avatar: "",
                        bio: "",
                        status: "offline",
                        isPending: true,
                    },
                ]}
                currentUserId="me-1"
                showViewAll={false}
                totalUsers={2}
                onViewAll={vi.fn()}
                onOpenProfile={vi.fn()}
                onToggleFriend={vi.fn()}
                t={translate}
            />
        );

        expect(html).toContain("Self User");
        expect(html).not.toContain('role="button"');
        expect(html).toContain('<button type="button" class="flex items-center gap-3 min-w-0 flex-1 text-left');
        expect(html).toContain(`aria-label="${translate("search.pendingRequest")}"`);
        expect((html.match(/<button/g) || []).length).toBe(3);
        expect((html.match(/aria-label=/g) || []).length).toBe(1);
    });

    it("renders SearchCommunitiesSection with safe Access button for joined communities and singular/plural member counts", () => {
        const html = renderToStaticMarkup(
            <SearchCommunitiesSection
                communities={[
                    {
                        id: "c-1",
                        name: "Indie Hub",
                        logo: "",
                        backdrop: "",
                        category: "RPG",
                        description: "RPG fans",
                        members: 1,
                        membersCount: 1,
                        onlineNow: 0,
                        tags: [],
                        joined: true,
                    },
                    {
                        id: "c-2",
                        name: "Hollow Knight",
                        logo: "",
                        backdrop: "",
                        category: "Metroidvania",
                        description: "HK fans",
                        members: 89,
                        membersCount: 89,
                        onlineNow: 2,
                        tags: [],
                        joined: false,
                    },
                ]}
                showViewAll={false}
                totalCommunities={2}
                onViewAll={vi.fn()}
                onOpenCommunity={vi.fn()}
                onToggleJoin={vi.fn()}
                t={translate}
            />
        );

        expect(html).toContain(`aria-label="${translate("community.accessButton")}"`);
        expect(html).toContain(`aria-label="${translate("community.join")}"`);
        expect(html).toContain(translate("search.memberSingular", { count: "1" }));
        expect(html).toContain(translate("search.members", { count: "89" }));
        expect(html).not.toContain('role="button"');
        expect(html).toContain('<button type="button" class="flex items-center gap-3 min-w-0 flex-1 text-left');
    });

    it("disables Next and avoids bogus range summary when currentPage exceeds totalPages", () => {
        const html = renderToStaticMarkup(
            <Pagination
                currentPage={999}
                totalPages={2}
                onPageChange={vi.fn()}
                totalItems={15}
                itemsPerPage={10}
            />
        );

        expect(html).not.toContain("9981");
        const nextBtnMatch = html.match(/<button[^>]*disabled=""[^>]*>[^<]*<span>[^<]*<\/span>/g);
        expect(nextBtnMatch).toBeTruthy();
    });
});
