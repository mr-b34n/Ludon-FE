import { describe, expect, it } from "vitest";
import { resolveVercelRoute } from "./VercelObservability";

describe("resolveVercelRoute", () => {
    it("normalizes static and dynamic TanStack Router routes to Vercel patterns", () => {
        expect(resolveVercelRoute("/_layout/", "/", "/")).toBe("/");
        expect(
            resolveVercelRoute("/_layout/post/$postId", "/post/$postId", "/post/123"),
        ).toBe("/post/[postId]");
        expect(
            resolveVercelRoute(
                "/_layout/game/$gameSlug",
                "/game/$gameSlug",
                "/game/elden-ring",
            ),
        ).toBe("/game/[gameSlug]");
        expect(
            resolveVercelRoute(
                "/_layout/community/$communityId",
                "/community/$communityId",
                "/community/42",
            ),
        ).toBe("/community/[communityId]");
        expect(
            resolveVercelRoute("/_layout/community/", "/community/", "/community"),
        ).toBe("/community");
        expect(
            resolveVercelRoute(
                "/_layout/profile/$userId",
                "/profile/$userId",
                "/profile/u1",
            ),
        ).toBe("/profile/[userId]");
        expect(resolveVercelRoute("__root__", "/", "/unknown")).toBe("/unknown");
    });
});
