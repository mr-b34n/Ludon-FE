import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
    CommunityDetailSkeleton,
    CommunityGridSkeleton,
    CommunityListSkeleton,
} from "./CommunitySkeleton";

describe("Community Skeleton Components", () => {
    it("renders CommunityGridSkeleton and CommunityListSkeleton matching card surfaces and staggered pulse", () => {
        const gridHtml = renderToStaticMarkup(<CommunityGridSkeleton count={1} />);
        expect(gridHtml).toContain("rounded-2xl bg-surface");
        expect(gridHtml).not.toContain("border-border");
        expect(gridHtml).toContain("aspect-[16/9]");
        expect(gridHtml).toContain("animation-delay:-450ms");

        const listHtml = renderToStaticMarkup(<CommunityListSkeleton count={1} />);
        expect(listHtml).toContain("rounded-xl bg-surface-inner/60");
        expect(listHtml).not.toContain("border-border");
        expect(listHtml).toContain("w-12 h-12 rounded-xl");
        expect(listHtml).toContain("animation-delay:-900ms");
    });

    it("renders CommunityDetailSkeleton with left sidebar, center hub feed, and xl right rail", () => {
        const html = renderToStaticMarkup(<CommunityDetailSkeleton />);
        expect(html).toContain("w-[200px] lg:w-[220px]");
        expect(html).toContain("hidden xl:flex w-[260px] shrink-0 flex-col gap-4");
        expect(html).toContain("animation-delay:-450ms");
    });
});
