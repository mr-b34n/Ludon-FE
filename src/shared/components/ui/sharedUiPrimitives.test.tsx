import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { EnvelopeOpen } from "@phosphor-icons/react";
import {
    Badge,
    DropdownMenu,
    SectionHeader,
    SettingRow,
    FilterChips,
    ActiveFilterPills,
    SidebarNavList,
    PasswordInput,
    LoadMoreFooter,
    Switch,
    UserAvatar,
    SearchInput,
    Skeleton,
    ErrorState,
} from "./index";
import { AppModal } from "./AppModal";
import { ConfirmDialog } from "./ConfirmDialog";

describe("Shared UI Primitives", () => {
    it("renders Badge variants, sizes, dot, and uppercase styling", () => {
        const html = renderToStaticMarkup(
            <Badge variant="gold" size="xs" dot uppercase>
                Owner
            </Badge>
        );
        expect(html).toContain("Owner");
        expect(html).toContain("uppercase");
        expect(html).toContain("rounded-full");
        expect(html).toContain("bg-amber-400");
    });

    it("renders ConfirmDialog with warning and confirmPhrase input disabled initially", () => {
        const html = renderToStaticMarkup(
            <ConfirmDialog
                isOpen={true}
                onClose={vi.fn()}
                onConfirm={vi.fn()}
                title="Delete community"
                description="This action cannot be undone."
                warning="All posts will be removed."
                confirmLabel="Delete"
                cancelLabel="Cancel"
                confirmPhrase="LUDON"
                variant="danger"
            />
        );
        expect(html).toContain("Delete community");
        expect(html).toContain("All posts will be removed.");
        expect(html).toContain('placeholder="LUDON"');
        expect(html).toContain('disabled=""');
    });

    it("renders DropdownMenu trigger and open menu items", () => {
        const html = renderToStaticMarkup(
            <DropdownMenu
                open={true}
                triggerAriaLabel="Post actions"
                items={[
                    { id: "edit", label: "Edit", onClick: vi.fn() },
                    { id: "delete", label: "Delete", tone: "danger", dividerBefore: true, onClick: vi.fn() },
                ]}
            />
        );
        expect(html).toContain('aria-label="Post actions"');
        expect(html).toContain('role="menu"');
        expect(html).toContain('role="menuitem"');
        expect(html).toContain('role="separator"');
        expect(html).toContain("text-rose-500");
    });

    it("renders SectionHeader and SettingRow with Switch size xs", () => {
        const headerHtml = renderToStaticMarkup(
            <SectionHeader title="Danger Zone" subtitle="Proceed with care" tone="danger" />
        );
        expect(headerHtml).toContain("Danger Zone");
        expect(headerHtml).toContain("text-rose-500");

        const rowHtml = renderToStaticMarkup(
            <SettingRow
                title="Allow comments"
                description="Members can reply"
                control={<Switch size="xs" checked={true} onCheckedChange={vi.fn()} />}
            />
        );
        expect(rowHtml).toContain("Allow comments");
        expect(rowHtml).toContain('role="switch"');
        expect(rowHtml).toContain('data-size="xs"');
        expect(rowHtml).toContain('aria-checked="true"');
    });

    it("renders FilterChips and ActiveFilterPills", () => {
        const chipsHtml = renderToStaticMarkup(
            <FilterChips
                items={[
                    { id: "vn", label: "VN" },
                    { id: "sea", label: "SEA" },
                ]}
                value="vn"
                onChange={vi.fn()}
                layout="grid"
                columns={2}
            />
        );
        expect(chipsHtml).toContain('aria-pressed="true"');
        expect(chipsHtml).toContain('aria-pressed="false"');
        expect(chipsHtml).toContain("grid-cols-2");

        const pillsHtml = renderToStaticMarkup(
            <ActiveFilterPills
                pills={[
                    { id: "r", label: "Region: VN", onRemove: vi.fn() },
                    { id: "v", label: "Voice: Discord", onRemove: vi.fn() },
                ]}
                clearAllLabel="Clear all"
                onClearAll={vi.fn()}
            />
        );
        expect(pillsHtml).toContain("Region: VN");
        expect(pillsHtml).toContain("Clear all");
    });

    it("renders SidebarNavList in expanded and collapsed states", () => {
        const sections = [
            {
                id: "main",
                title: "General",
                items: [
                    { id: "home", label: "Home", badge: 3 },
                    { id: "about", label: "About", description: "Community info" },
                ],
            },
        ];

        const expandedHtml = renderToStaticMarkup(
            <SidebarNavList sections={sections} value="home" onChange={vi.fn()} showChevron />
        );
        expect(expandedHtml).toContain('aria-current="page"');
        expect(expandedHtml).toContain("General");
        expect(expandedHtml).toContain(">3<");
        expect(expandedHtml).toContain("Community info");

        const collapsedHtml = renderToStaticMarkup(
            <SidebarNavList sections={sections} value="home" onChange={vi.fn()} collapsed />
        );
        expect(collapsedHtml).toContain('title="Home"');
        expect(collapsedHtml).not.toContain("Community info");

        const accentHtml = renderToStaticMarkup(
            <SidebarNavList
                sections={sections}
                value="about"
                onChange={vi.fn()}
                showChevron
                activeVariant="accent"
            />
        );
        expect(accentHtml).toContain("bg-surface-active text-text font-bold");
        expect(accentHtml).toContain("w-[3px] rounded-full bg-primary");
        expect(accentHtml).not.toContain("bg-primary/10");
        expect(accentHtml).not.toContain("bg-primary/15");
        expect(accentHtml).not.toContain("w-9 h-9 rounded-xl");
    });

    it("renders PasswordInput, LoadMoreFooter, UserAvatar presence status, SearchInput loading, and ErrorState compact", () => {
        const pwHtml = renderToStaticMarkup(<PasswordInput placeholder="Password" />);
        expect(pwHtml).toContain('type="password"');
        expect(pwHtml).toContain('aria-label="Show password"');

        const footerHtml = renderToStaticMarkup(
            <LoadMoreFooter
                hasMore={true}
                isLoading={false}
                onLoadMore={vi.fn()}
                loadMoreLabel="Load more posts"
            />
        );
        expect(footerHtml).toContain("Load more posts");

        const avatarOnlineHtml = renderToStaticMarkup(
            <UserAvatar name="Alice" status="online" />
        );
        expect(avatarOnlineHtml).toContain("bg-emerald-500");

        const searchLoadingHtml = renderToStaticMarkup(
            <SearchInput value="cs2" onChange={vi.fn()} loading={true} />
        );
        expect(searchLoadingHtml).toContain("animate-spin");

        const errCompactHtml = renderToStaticMarkup(
            <ErrorState variant="compact" message="Failed to load" onRetry={vi.fn()} />
        );
        expect(errCompactHtml).toContain('role="alert"');
        expect(errCompactHtml).toContain("Failed to load");
    });

    it("renders Skeleton with optional staggered step delay and merges custom styles", () => {
        const defaultHtml = renderToStaticMarkup(<Skeleton className="h-4 w-20" />);
        expect(defaultHtml).toContain('aria-hidden="true"');
        expect(defaultHtml).toContain("skeleton-fb");
        expect(defaultHtml).not.toContain("animation-delay");

        const steppedHtml = renderToStaticMarkup(
            <Skeleton step={2} style={{ width: "40px" }} />
        );
        expect(steppedHtml).toContain("animation-delay:-900ms");
        expect(steppedHtml).toContain("width:40px");
    });

    it("renders AppModal when icon is a Phosphor component reference or React element", () => {
        const componentIconHtml = renderToStaticMarkup(
            <AppModal isOpen={true} onClose={vi.fn()} title="Verify Email" icon={EnvelopeOpen}>
                <p>Check your inbox</p>
            </AppModal>
        );
        expect(componentIconHtml).toContain("Verify Email");
        expect(componentIconHtml).toContain("<svg");

        const elementIconHtml = renderToStaticMarkup(
            <AppModal isOpen={true} onClose={vi.fn()} title="Verify Email" icon={<EnvelopeOpen />}>
                <p>Check your inbox</p>
            </AppModal>
        );
        expect(elementIconHtml).toContain("Verify Email");
        expect(elementIconHtml).toContain("<svg");
    });
});
