import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TabBar, type TabBarItem } from "./TabBar";
import { getNextTabIndex } from "./tabBarUtils";

type SampleTab = "all" | "unread" | "online";

const sampleItems: TabBarItem<SampleTab>[] = [
    { id: "all", label: "All" },
    { id: "unread", label: "Unread", badgeDot: true },
    { id: "online", label: "Online" },
];

describe("TabBar", () => {
    it("renders accessible tablist, borderless tray, bold gray active tab, and muted inactive text", () => {
        const html = renderToStaticMarkup(
            <TabBar
                items={sampleItems}
                value="all"
                onChange={vi.fn()}
                ariaLabel="Filter conversations"
                variant="pill"
            />
        );

        expect(html).toContain('role="tablist"');
        expect(html).toContain('aria-label="Filter conversations"');
        expect(html).toContain('role="tab"');
        expect(html).toContain('aria-selected="true"');
        expect(html).toContain('aria-selected="false"');
        expect(html).toContain('tabindex="0"');
        expect(html).toContain('tabindex="-1"');

        expect(html).toContain("bg-surface-hover");
        expect(html).toContain("font-bold");
        expect(html).toContain("bg-surface dark:bg-border-strong text-text");
        expect(html).toContain("text-text-muted");
        expect(html).toContain("rounded-full");
        expect(html).not.toContain("border-border");
        expect(html).not.toContain("ring-1");
        expect(html).not.toContain("bg-brand-600");

        // badgeDot uses bg-primary
        expect(html).toContain("bg-primary");
    });

    it("supports equal-width layout with badgeDot on active gray tab", () => {
        const html = renderToStaticMarkup(
            <TabBar
                items={sampleItems}
                value="unread"
                onChange={vi.fn()}
                variant="pill"
                layout="equal"
            />
        );

        expect(html).toContain("grid-flow-col auto-cols-fr");
        expect(html).toContain("bg-primary");
    });

    it("supports segmented variant and wrap layout", () => {
        const html = renderToStaticMarkup(
            <TabBar
                items={sampleItems}
                value="online"
                onChange={vi.fn()}
                variant="segmented"
                layout="wrap"
                size="md"
            />
        );

        expect(html).toContain("rounded-xl");
        expect(html).toContain("rounded-lg");
        expect(html).toContain("flex-wrap");
        expect(html).toContain("text-text-muted");
    });

    it("supports underline variant, numeric badges, and hideLabel icon-only mode", () => {
        const underlineHtml = renderToStaticMarkup(
            <TabBar
                items={[
                    { id: "overview", label: "Overview", badge: 5 },
                    { id: "updates", label: "Updates" },
                ]}
                value="overview"
                onChange={vi.fn()}
                variant="underline"
            />
        );

        expect(underlineHtml).toContain("border-b-2");
        expect(underlineHtml).toContain("border-primary");
        expect(underlineHtml).toContain(">5<");
        expect(underlineHtml).not.toContain("bg-surface-hover");

        const iconOnlyHtml = renderToStaticMarkup(
            <TabBar
                items={[
                    { id: "grid", label: "Grid view", icon: <span>G</span>, hideLabel: true },
                    { id: "list", label: "List view", icon: <span>L</span>, hideLabel: true },
                ]}
                value="grid"
                onChange={vi.fn()}
                variant="segmented"
            />
        );

        expect(iconOnlyHtml).toContain('aria-label="Grid view"');
        expect(iconOnlyHtml).toContain('class="sr-only"');
    });
});

describe("getNextTabIndex", () => {
    const items: TabBarItem<string>[] = [
        { id: "a", label: "A" },
        { id: "b", label: "B", disabled: true },
        { id: "c", label: "C" },
        { id: "d", label: "D" },
    ];

    it("moves across enabled tabs with ArrowRight/ArrowLeft/Home/End and wraps", () => {
        expect(getNextTabIndex("ArrowRight", 0, items)).toBe(2);
        expect(getNextTabIndex("ArrowRight", 3, items)).toBe(0);
        expect(getNextTabIndex("ArrowLeft", 2, items)).toBe(0);
        expect(getNextTabIndex("ArrowLeft", 0, items)).toBe(3);
        expect(getNextTabIndex("Home", 3, items)).toBe(0);
        expect(getNextTabIndex("End", 0, items)).toBe(3);
        expect(getNextTabIndex("Enter", 0, items)).toBeNull();
    });
});
