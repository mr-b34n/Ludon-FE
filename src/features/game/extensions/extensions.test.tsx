import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { GameData } from "../types";
import { GameHero } from "../components/GameHero";
import { GameSidebar } from "../components/GameSidebar";
import { GameDiscussionsTab } from "../components/GameDiscussionsTab";
import {
    classifySteamFeature,
    groupGameFeatures,
} from "./packs/hollow-knight/HallownestArchiveSidebar";
import {
    ExtensionSlot,
    ExtensionSlotErrorBoundary,
    FONT_PRESET_FAMILIES,
    GAME_EXTENSION_REGISTRY,
    buildExtensionThemeStyle,
    clearGameExtensionCache,
    defineGameExtension,
    getCachedGameExtension,
    getContrastRatio,
    isValidHexColor,
    loadGameExtension,
    resolveExtensionTitleTypography,
    resolveGameExtensionManifest,
    validateGameExtension,
    validateRegistryManifests,
    type GameExtensionManifest,
    type GamePageExtension,
} from "./index";

vi.mock("@tanstack/react-router", () => ({
    useNavigate: () => vi.fn(),
}));

const sampleGame: GameData = {
    slug: "cyberpunk-2077",
    appid: 1091500,
    name: "Cyberpunk 2077",
    communityId: "comm-cp",
    developer: "CD PROJEKT RED",
    releaseDate: "2020",
    genres: ["RPG", "Open World"],
    screenshots: [],
    headerImage: "https://cdn.example.com/1091500/header.jpg",
};

const validCyberpunkExtension: GamePageExtension = defineGameExtension({
    id: "cyberpunk-2077",
    name: "Cyberpunk 2077",
    themes: {
        dark: {
            primary: "#FCEE0A",
            primaryHover: "#E5D800",
            primaryForeground: "#090B0E",
            primarySoft: "#2A2708",
            primaryGlow: "rgba(252, 238, 10, 0.22)",
            bg: "#0A0A0D",
            surface: "#121218",
            surfaceHover: "#1C1C26",
            surfaceInner: "#16161E",
            border: "#2B2B38",
            borderSubtle: "#1F1F29",
            borderStrong: "#3F3F52",
            heroAmbientGlow: "radial-gradient(circle at top, rgba(252, 238, 10, 0.14), transparent 60%)",
        },
        light: {
            primary: "#6B5E00",
            primaryHover: "#524800",
            primaryForeground: "#FFFFFF",
            primarySoft: "#F5F0C6",
            primaryGlow: "rgba(107, 94, 0, 0.16)",
        },
    },
    typography: {
        titleFontPreset: "mono",
        titleClassName: "tracking-wider",
    },
    slots: {
        HeroAtmosphere: ({ theme }) => (
            <div data-testid="slot-atmosphere" data-theme={theme} />
        ),
        HeroTitleOrnament: ({ game }) => (
            <div data-testid="slot-ornament">{game.slug}-ornament</div>
        ),
        HeroWidget: ({ game }) => (
            <div data-testid="slot-hero-widget">{game.name} Hero Widget</div>
        ),
        SidebarWidget: ({ game }) => (
            <div data-testid="slot-sidebar">{game.name} Widget</div>
        ),
    },
});

describe("Game Page Extensions Core", () => {
    beforeEach(() => {
        clearGameExtensionCache();
        vi.restoreAllMocks();
    });

    describe("resolveGameExtensionManifest", () => {
        const manifests: GameExtensionManifest[] = [
            {
                id: "hollow-knight",
                appids: [367520],
                slugs: ["hollow-knight", "hk"],
                load: async () => ({ default: validCyberpunkExtension }),
            },
            {
                id: "cyberpunk-2077",
                appids: [1091500],
                slugs: ["cyberpunk-2077", "cp2077"],
                load: async () => ({ default: validCyberpunkExtension }),
            },
        ];

        it("matches by appid with highest priority", () => {
            const match = resolveGameExtensionManifest(
                { appid: 367520, slug: "cyberpunk-2077" },
                manifests
            );
            expect(match?.id).toBe("hollow-knight");
        });

        it("matches by canonicalSlug, slug, and aliases (case-insensitive & trimmed)", () => {
            expect(
                resolveGameExtensionManifest({ canonicalSlug: "  HK  " }, manifests)?.id
            ).toBe("hollow-knight");
            expect(
                resolveGameExtensionManifest({ slug: "CP2077" }, manifests)?.id
            ).toBe("cyberpunk-2077");
            expect(
                resolveGameExtensionManifest(
                    { slug: "unknown", aliases: ["  Hollow-Knight "] },
                    manifests
                )?.id
            ).toBe("hollow-knight");
        });

        it("ignores invalid appids and returns null for unmatched games", () => {
            expect(
                resolveGameExtensionManifest({ appid: 0, slug: "unthemed-game" }, manifests)
            ).toBeNull();
            expect(
                resolveGameExtensionManifest({ appid: -5, slug: "other-game" }, manifests)
            ).toBeNull();
            expect(resolveGameExtensionManifest({ slug: "unthemed-game" }, [])).toBeNull();
        });
    });

    describe("loadGameExtension & caching", () => {
        it("caches resolved extension and deduplicates concurrent loads", async () => {
            let resolveImport: ((value: { default: GamePageExtension }) => void) | undefined;
            const loadSpy = vi.fn(
                () =>
                    new Promise<{ default: GamePageExtension }>((resolve) => {
                        resolveImport = resolve;
                    })
            );

            const manifest: GameExtensionManifest = {
                id: "cyberpunk-2077",
                slugs: ["cyberpunk-2077"],
                load: loadSpy,
            };

            const p1 = loadGameExtension(manifest);
            const p2 = loadGameExtension(manifest);
            expect(loadSpy).toHaveBeenCalledTimes(1);

            resolveImport?.({ default: validCyberpunkExtension });
            const [r1, r2] = await Promise.all([p1, p2]);

            expect(r1?.id).toBe("cyberpunk-2077");
            expect(r2).toBe(r1);
            expect(getCachedGameExtension("cyberpunk-2077")).toBe(r1);

            const r3 = await loadGameExtension(manifest);
            expect(r3).toBe(r1);
            expect(loadSpy).toHaveBeenCalledTimes(1);
        });

        it("supports direct module return values without default export", async () => {
            const manifest: GameExtensionManifest = {
                id: "cyberpunk-2077",
                slugs: ["cyberpunk-2077"],
                load: async () => validCyberpunkExtension,
            };
            const result = await loadGameExtension(manifest);
            expect(result?.id).toBe("cyberpunk-2077");
        });

        it("returns null gracefully on mismatched id or rejected dynamic import", async () => {
            const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

            const mismatchedManifest: GameExtensionManifest = {
                id: "wrong-id",
                slugs: ["wrong-id"],
                load: async () => ({ default: validCyberpunkExtension }),
            };
            expect(await loadGameExtension(mismatchedManifest)).toBeNull();
            expect(getCachedGameExtension("wrong-id")).toBeNull();

            const failingManifest: GameExtensionManifest = {
                id: "broken-pack",
                slugs: ["broken-pack"],
                load: async () => {
                    throw new Error("chunk failed");
                },
            };
            expect(await loadGameExtension(failingManifest)).toBeNull();
            expect(getCachedGameExtension("broken-pack")).toBeNull();
            expect(warnSpy).toHaveBeenCalled();
        });
    });

    describe("buildExtensionThemeStyle & resolveExtensionTitleTypography", () => {
        it("returns undefined when extension is null", () => {
            expect(buildExtensionThemeStyle(null, "dark")).toBeUndefined();
            expect(resolveExtensionTitleTypography(null)).toEqual({});
        });

        it("emits both --app-* and --color-* CSS variables for dark and light modes", () => {
            const darkStyle = buildExtensionThemeStyle(validCyberpunkExtension, "dark") as Record<
                string,
                string
            >;
            expect(darkStyle["--app-primary"]).toBe("#FCEE0A");
            expect(darkStyle["--color-primary"]).toBe("#FCEE0A");
            expect(darkStyle["--app-primary-foreground"]).toBe("#090B0E");
            expect(darkStyle["--color-primary-foreground"]).toBe("#090B0E");
            expect(darkStyle["--app-bg"]).toBe("#0A0A0D");
            expect(darkStyle["--color-background"]).toBe("#0A0A0D");
            expect(darkStyle["--color-surface"]).toBe("#121218");
            expect(darkStyle["--color-surface-raised"]).toBe("#1C1C26");
            expect(darkStyle["--color-border-strong"]).toBe("#3F3F52");
            expect(darkStyle["--game-hero-ambient-glow"]).toContain("radial-gradient");

            const lightStyle = buildExtensionThemeStyle(validCyberpunkExtension, "light") as Record<
                string,
                string
            >;
            expect(lightStyle["--app-primary"]).toBe("#6B5E00");
            expect(lightStyle["--color-primary"]).toBe("#6B5E00");
            expect(lightStyle["--color-primary-foreground"]).toBe("#FFFFFF");
            expect(lightStyle["--app-bg"]).toBeUndefined();
            expect(lightStyle["--game-hero-ambient-glow"]).toBeUndefined();
        });

        it("resolves preset font family and custom title classes", () => {
            const typography = resolveExtensionTitleTypography(validCyberpunkExtension);
            expect(typography.style?.fontFamily).toBe(FONT_PRESET_FAMILIES.mono);
            expect(typography.className).toBe("tracking-wider");
        });
    });

    describe("validateGameExtension & validateRegistryManifests", () => {
        it("validates hex format and WCAG contrast math accurately", () => {
            expect(isValidHexColor("#fff")).toBe(true);
            expect(isValidHexColor("#1688E8")).toBe(true);
            expect(isValidHexColor("rgb(0,0,0)")).toBe(false);
            expect(isValidHexColor("#12345")).toBe(false);
            expect(getContrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
        });

        it("passes a high-contrast extension with dark ink on yellow primary", () => {
            expect(validateGameExtension(validCyberpunkExtension)).toEqual([]);
        });

        it("flags low-contrast button text, invalid hex colors, and missing modes", () => {
            const badExtension: GamePageExtension = {
                id: "Bad_ID",
                name: "",
                themes: {
                    dark: {
                        primary: "#FCEE0A",
                        primaryHover: "#E5D800",
                        primaryForeground: "#FFFFFF",
                        primarySoft: "not-a-hex" as `#${string}`,
                        primaryGlow: "rgba(0,0,0,0.2)",
                        bg: "#CCCCCC",
                        surface: "#EEEEEE",
                    },
                    light: undefined as unknown as GamePageExtension["themes"]["light"],
                },
            };

            const errors = validateGameExtension(badExtension);
            expect(errors.some((e) => e.includes("kebab-case"))).toBe(true);
            expect(errors.some((e) => e.includes('"name"'))).toBe(true);
            expect(errors.some((e) => e.includes("primarySoft"))).toBe(true);
            expect(errors.some((e) => e.includes("primary (#FCEE0A) and primaryForeground (#FFFFFF)"))).toBe(true);
            expect(errors.some((e) => e.includes("overridden bg"))).toBe(true);
            expect(errors.some((e) => e.includes("overridden surface"))).toBe(true);
            expect(errors.some((e) => e.includes("Missing theme token object"))).toBe(true);
        });

        it("detects duplicate ids, appids, slugs, and malformed matchers in registry manifests", () => {
            const badManifests: GameExtensionManifest[] = [
                {
                    id: "dup-game",
                    appids: [100],
                    slugs: ["dup-game"],
                    load: async () => validCyberpunkExtension,
                },
                {
                    id: "dup-game",
                    appids: [100, -1],
                    slugs: ["dup-game", "UpperCase"],
                    load: async () => validCyberpunkExtension,
                },
                {
                    id: "empty-matcher",
                    load: async () => validCyberpunkExtension,
                },
            ];

            const errors = validateRegistryManifests(badManifests);
            expect(errors.some((e) => e.includes('Duplicate manifest id "dup-game"'))).toBe(true);
            expect(errors.some((e) => e.includes("Duplicate appid 100"))).toBe(true);
            expect(errors.some((e) => e.includes("positive integer"))).toBe(true);
            expect(errors.some((e) => e.includes('Duplicate slug "dup-game"'))).toBe(true);
            expect(errors.some((e) => e.includes("lowercase"))).toBe(true);
            expect(errors.some((e) => e.includes("at least one appid or slug"))).toBe(true);
        });
    });

    describe("Production GAME_EXTENSION_REGISTRY guardrail", () => {
        it("has valid unique manifests and every registered pack passes WCAG & schema checks", async () => {
            expect(validateRegistryManifests(GAME_EXTENSION_REGISTRY)).toEqual([]);

            for (const manifest of GAME_EXTENSION_REGISTRY) {
                const ext = await loadGameExtension(manifest);
                expect(ext, `Extension "${manifest.id}" failed to load`).not.toBeNull();
                expect(ext?.id).toBe(manifest.id);
                expect(validateGameExtension(ext as GamePageExtension)).toEqual([]);
            }
        });

        it("resolves, validates, and renders the Hollow Knight Forgotten Kingdom pack cleanly without fake HUD chrome", async () => {
            const byAppid = resolveGameExtensionManifest({ appid: 367520 });
            const bySlug = resolveGameExtensionManifest({ slug: "hollow-knight" });

            expect(byAppid?.id).toBe("hollow-knight");
            expect(bySlug?.id).toBe("hollow-knight");

            const hkExt = await loadGameExtension(byAppid!);
            expect(hkExt).not.toBeNull();
            expect(validateGameExtension(hkExt!)).toEqual([]);
            expect(hkExt?.layout?.hideOverviewGallery).toBe(true);
            expect(hkExt?.layout?.hideOverviewShortDescription).toBeUndefined();
            expect(hkExt?.slots?.HeroLayout).toBeDefined();
            expect(hkExt?.slots?.SidebarLayout).toBeDefined();
            expect(hkExt?.slots?.OverviewLead).toBeUndefined();
            expect(hkExt?.slots?.OverviewAfterAbout).toBeDefined();

            const darkStyle = buildExtensionThemeStyle(hkExt, "dark") as Record<string, string>;
            expect(darkStyle["--color-primary"]).toBe("#A8D8E8");
            expect(darkStyle["--color-primary-foreground"]).toBe("#0B1220");
            expect(darkStyle["--color-background"]).toBe("#0B1220");
            expect(darkStyle["--color-surface"]).toBe("#19283B");
            expect(darkStyle["--color-surface-inner"]).toBe("#111C2D");

            const lightStyle = buildExtensionThemeStyle(hkExt, "light") as Record<string, string>;
            expect(lightStyle["--color-primary"]).toBe("#1F4A6E");
            expect(lightStyle["--color-primary-foreground"]).toBe("#FFFFFF");

            const hkGame: GameData = {
                ...sampleGame,
                slug: "hollow-knight",
                appid: 367520,
                name: "Hollow Knight",
                genres: ["Action", "Adventure", "Indie"],
                metacriticScore: 87,
                recommendationsCount: 516573,
            };

            const heroHtml = renderToStaticMarkup(
                <GameHero
                    game={hkGame}
                    isFollowing={false}
                    onToggleFollow={vi.fn()}
                    community={{
                        id: "comm-hk",
                        name: "Hallownest Hub",
                        logo: "",
                        backdrop: "",
                        category: "Action",
                        description: "",
                        members: 1200,
                        onlineNow: 45,
                        tags: [],
                        joined: false,
                    }}
                    isCommunityJoined={false}
                    onCommunityAction={vi.fn()}
                    extension={hkExt}
                    theme="dark"
                />
            );
            expect(heroHtml).toContain('id="game-stage-hero"');
            expect(heroHtml).toContain('data-hk-hero-layout="hallownest"');
            expect(heroHtml).toContain('data-hk-hero-meta="true"');
            expect(heroHtml).toContain('data-hk-stage-rail="true"');
            expect(heroHtml).toContain("hidden 2xl:flex");
            expect(heroHtml).not.toContain("hidden xl:flex");
            expect(heroHtml).toContain("opacity-0 translate-x-1.5 group-hover:opacity-100");
            expect(heroHtml).toContain('data-hk-stage-btn="game-stage-hero"');
            expect(heroHtml).toContain('data-hk-stage-btn="game-about-details"');
            expect(heroHtml).toContain('data-hk-stage-btn="game-stage-gallery"');
            expect(heroHtml).toContain('data-hk-stage-btn="game-stage-related"');
            expect(heroHtml).toContain("hollow-knight-atmosphere");
            expect(heroHtml).toContain('data-hk-architecture="city-of-tears"');
            expect(heroHtml).toContain("hk-ember");
            expect(heroHtml).toContain("hk-rain");
            expect(heroHtml).not.toContain("data-hk-biome");
            expect(heroHtml).toContain("hollow-knight-title-ornament");
            expect(heroHtml).toContain("The Forgotten Kingdom");
            expect(heroHtml).toContain('data-game-genre-badge="true"');
            expect(heroHtml).toContain("Action");
            expect(heroHtml).toContain("Adventure");
            expect(heroHtml).toContain("Indie");
            expect(heroHtml).toContain("Cinzel");
            expect(heroHtml).toContain("font-bold");
            expect(heroHtml).toContain('data-hk-metascore="high"');
            expect(heroHtml).toContain("var(--game-hero-ambient-glow)");
            expect(heroHtml).toContain("Metascore");
            expect(heroHtml).toContain("Join Community");
            expect(heroHtml).toContain('data-hk-open-hub-btn="true"');
            expect(heroHtml).toContain('aria-pressed="false"');
            expect(heroHtml).toContain('data-hk-follow-btn="true"');
            expect(heroHtml).toContain("rounded-sm");
            expect(heroHtml).not.toContain("hidden sm:block");
            expect(heroHtml).not.toContain("Follow Game");
            // Ensure fake gameplay HUD & non-functional roleplay buttons are removed
            expect(heroHtml).not.toContain("data-hk-hud");
            expect(heroHtml).not.toContain("3400");
            expect(heroHtml).not.toContain("Dream Nail");
            expect(heroHtml).not.toContain("Rest at Bench");
            expect(heroHtml).not.toContain("Mask 1:");

            const joinedHeroHtml = renderToStaticMarkup(
                <GameHero
                    game={hkGame}
                    isFollowing={false}
                    onToggleFollow={vi.fn()}
                    community={{
                        id: "comm-hk",
                        name: "Hallownest Hub",
                        logo: "",
                        backdrop: "",
                        category: "Action",
                        description: "",
                        members: 1200,
                        onlineNow: 45,
                        tags: [],
                        joined: true,
                    }}
                    isCommunityJoined={true}
                    onCommunityAction={vi.fn()}
                    extension={hkExt}
                    theme="dark"
                />
            );
            expect(joinedHeroHtml).toContain('data-hk-open-hub-btn="true"');
            expect(joinedHeroHtml).toContain("hk-hub-btn");
            expect(joinedHeroHtml).toContain("Open Hub");

            const hkGameWithShots: GameData = {
                ...hkGame,
                screenshotItems: [
                    {
                        id: 1,
                        thumbnail: "https://cdn.example.com/hk-1-thumb.jpg",
                        full: "https://cdn.example.com/hk-1-full.jpg",
                    },
                    {
                        id: 2,
                        thumbnail: "https://cdn.example.com/hk-2-thumb.jpg",
                        full: "https://cdn.example.com/hk-2-full.jpg",
                    },
                ],
            };

            const afterAboutHtml = renderToStaticMarkup(
                <ExtensionSlot
                    slot={hkExt?.slots?.OverviewAfterAbout}
                    slotName="OverviewAfterAbout"
                    extensionId={hkExt?.id}
                    game={hkGameWithShots}
                    theme="dark"
                />
            );
            expect(afterAboutHtml).toContain('id="game-stage-gallery"');
            expect(afterAboutHtml).toContain("hollow-knight-overview-showcase");
            expect(afterAboutHtml).toContain('data-hk-showcase-inline="true"');
            expect(afterAboutHtml).toContain('data-hk-gallery="true"');
            expect(afterAboutHtml).toContain("Memory Fragments");
            expect(afterAboutHtml).not.toContain("01 / 02");
            expect(afterAboutHtml).not.toContain("Greenpath");
            expect(afterAboutHtml).not.toContain("Crystal Peak");
            expect(afterAboutHtml).not.toContain("Deepnest");
            expect(afterAboutHtml).toContain("Screenshot 1");
            expect(afterAboutHtml).toContain("Thumbnail 1");
            expect(afterAboutHtml).toContain("Thumbnail 2");

            const afterAboutNoShotsHtml = renderToStaticMarkup(
                <ExtensionSlot
                    slot={hkExt?.slots?.OverviewAfterAbout}
                    slotName="OverviewAfterAbout"
                    extensionId={hkExt?.id}
                    game={{ ...hkGame, screenshots: [], screenshotItems: [] }}
                    theme="dark"
                />
            );
            expect(afterAboutNoShotsHtml).toBe("");

            const sidebarHtml = renderToStaticMarkup(
                <GameSidebar
                    game={{
                        ...hkGame,
                        steamAvailable: true,
                        steamUrl: "https://store.steampowered.com/app/367520/Hollow_Knight/",
                        categories: [
                            { id: 2, description: "Single-player" },
                            { id: 22, description: "Steam Achievements" },
                            { id: 41, description: "Remote Play on Phone" },
                        ],
                    }}
                    extension={hkExt}
                    theme="light"
                />
            );
            expect(sidebarHtml).toContain("lg:sticky lg:top-20 lg:self-start");
            expect(sidebarHtml).toContain('data-game-sidebar-card="details"');
            expect(sidebarHtml).toContain('data-game-sidebar-card="features"');
            expect(sidebarHtml).toContain('data-game-detail-row="true"');
            expect(sidebarHtml).toContain('data-game-feature-badge="true"');
            expect(sidebarHtml).toContain('data-game-steam-link="true"');
            expect(sidebarHtml).toContain("Play &amp; Controls");
            expect(sidebarHtml).toContain("Platform &amp; Milestones");
            expect(sidebarHtml).toContain("Remote &amp; Sharing");
            expect(sidebarHtml).toContain("Single-player");
            expect(sidebarHtml).toContain("Steam Achievements");
            expect(sidebarHtml).toContain("Remote Play on Phone");
            expect(sidebarHtml).toContain("Archive");
            expect(sidebarHtml).not.toContain("Greenpath");
            expect(sidebarHtml).not.toContain("Grimm Troupe");
            expect(sidebarHtml).not.toContain("Dream Realm");

            const defaultSidebarHtml = renderToStaticMarkup(
                <GameSidebar
                    game={{
                        ...hkGame,
                        categories: [{ id: 2, description: "Single-player" }],
                    }}
                    extension={null}
                    theme="dark"
                />
            );
            expect(defaultSidebarHtml).toContain("rounded-lg bg-surface/40");
            expect(defaultSidebarHtml).not.toContain("Play &amp; Controls");
            expect(defaultSidebarHtml).not.toContain("hk-feature-notch");
        });

        it("groups Hollow Knight Steam categories by official numeric ID regardless of locale with graceful fallback", () => {
            const localizedCategories = [
                { id: "2", description: "Chơi đơn" },
                { id: 22, description: "Thành tựu Steam" },
                { id: 28, description: "Hỗ trợ tay cầm đầy đủ" },
                { id: 29, description: "Thẻ trao đổi Steam" },
                { id: 23, description: "Lưu đám mây" },
                { id: 41, description: "Remote Play trên điện thoại" },
                { id: 42, description: "Remote Play trên máy tính bảng" },
                { id: 43, description: "Remote Play trên TV" },
                { id: "62", description: "Chia sẻ gia đình" },
            ];

            const groups = groupGameFeatures(localizedCategories);
            expect(groups.map((g) => [g.id, g.items.length])).toEqual([
                ["play", 2],
                ["platform", 3],
                ["remote", 4],
            ]);
            expect(groups.find((g) => g.id === "play")?.items.map((i) => i.description)).toEqual([
                "Chơi đơn",
                "Hỗ trợ tay cầm đầy đủ",
            ]);
            expect(groups.find((g) => g.id === "platform")?.items.map((i) => i.description)).toEqual([
                "Thành tựu Steam",
                "Thẻ trao đổi Steam",
                "Lưu đám mây",
            ]);
            expect(groups.find((g) => g.id === "remote")?.items.map((i) => i.description)).toEqual([
                "Remote Play trên điện thoại",
                "Remote Play trên máy tính bảng",
                "Remote Play trên TV",
                "Chia sẻ gia đình",
            ]);

            expect(classifySteamFeature({ id: 9999, description: "VR Supported" })).toBe("play");
            expect(classifySteamFeature({ id: 9999, description: "Custom Perk" })).toBe("other");
            expect(classifySteamFeature({ id: "", description: "Custom Perk" })).toBe("other");
            expect(classifySteamFeature({ id: "   ", description: "Custom Perk" })).toBe("other");

            const fallbackGroups = groupGameFeatures([
                { id: 9999, description: "VR Supported" },
                { id: 9999, description: "Custom Perk" },
                { id: "", description: "Another Perk" },
            ]);
            expect(fallbackGroups.map((g) => [g.id, g.items.length])).toEqual([
                ["play", 1],
                ["other", 2],
            ]);
        });
    });

    describe("ExtensionSlot & Game component integration", () => {
        it("renders slots when provided and returns null when omitted", () => {
            const emptyHtml = renderToStaticMarkup(
                <ExtensionSlot
                    slotName="HeroAtmosphere"
                    extensionId="cyberpunk-2077"
                    game={sampleGame}
                    theme="dark"
                />
            );
            expect(emptyHtml).toBe("");

            const slotHtml = renderToStaticMarkup(
                <ExtensionSlot
                    slot={validCyberpunkExtension.slots?.HeroTitleOrnament}
                    slotName="HeroTitleOrnament"
                    extensionId="cyberpunk-2077"
                    game={sampleGame}
                    theme="dark"
                />
            );
            expect(slotHtml).toContain("cyberpunk-2077-ornament");
        });

        it("isolates slot errors in ExtensionSlotErrorBoundary and resets on resetKey change", () => {
            const boundary = new ExtensionSlotErrorBoundary({
                resetKey: "broken-pack",
                slotName: "SidebarWidget",
                children: <span>Slot OK</span>,
            });

            const errorState = ExtensionSlotErrorBoundary.getDerivedStateFromError();
            expect(errorState).toEqual({ hasError: true });

            boundary.state = { ...boundary.state, ...errorState };
            expect(boundary.render()).toBeNull();

            const resetState = ExtensionSlotErrorBoundary.getDerivedStateFromProps(
                {
                    resetKey: "next-pack",
                    slotName: "SidebarWidget",
                    children: <span>Slot OK</span>,
                },
                boundary.state
            );
            expect(resetState).toEqual({ hasError: false, prevResetKey: "next-pack" });

            boundary.state = { ...boundary.state, ...resetState };
            expect(boundary.render()).toBeTruthy();

            const fallbackBoundary = new ExtensionSlotErrorBoundary({
                resetKey: "broken-hero",
                slotName: "HeroLayout",
                fallback: <span>Default Hero Fallback</span>,
                children: <span>Custom Hero</span>,
            });
            fallbackBoundary.state = {
                ...fallbackBoundary.state,
                ...ExtensionSlotErrorBoundary.getDerivedStateFromError(),
            };
            expect(renderToStaticMarkup(fallbackBoundary.render() as React.ReactElement)).toContain(
                "Default Hero Fallback"
            );
        });

        it("renders custom HeroLayout override inside GameHero and forwards follow/community props", () => {
            const customLayoutExt: GamePageExtension = {
                ...validCyberpunkExtension,
                id: "custom-layout-game",
                slots: {
                    HeroLayout: ({ game, isFollowing, community }) => (
                        <section data-testid="custom-hero-override">
                            <h1>{game.name}</h1>
                            <span data-following={String(isFollowing)}>{community?.name ?? "no-comm"}</span>
                        </section>
                    ),
                },
            };

            const html = renderToStaticMarkup(
                <GameHero
                    game={sampleGame}
                    isFollowing={true}
                    onToggleFollow={vi.fn()}
                    community={{
                        id: "comm-cp",
                        name: "Night City Hub",
                        logo: "",
                        backdrop: "",
                        category: "RPG",
                        description: "",
                        members: 500,
                        onlineNow: 20,
                        tags: [],
                        joined: false,
                    }}
                    extension={customLayoutExt}
                    theme="dark"
                />
            );

            expect(html).toContain('data-testid="custom-hero-override"');
            expect(html).toContain('data-following="true"');
            expect(html).toContain("Night City Hub");
            expect(html).not.toContain("data-game-hero-card");
        });

        it("renders GameHero and GameSidebar with extension slots and primary-foreground button token", () => {
            const defaultHeroHtml = renderToStaticMarkup(
                <GameHero
                    game={sampleGame}
                    isFollowing={false}
                    onToggleFollow={vi.fn()}
                    community={{
                        id: "comm-cp",
                        name: "Night City Hub",
                        logo: "",
                        backdrop: "",
                        category: "RPG",
                        description: "",
                        members: 500,
                        onlineNow: 20,
                        tags: [],
                        joined: false,
                    }}
                    isCommunityJoined={false}
                    onCommunityAction={vi.fn()}
                    extension={null}
                    theme="dark"
                />
            );
            expect(defaultHeroHtml).toContain("text-primary-foreground");
            expect(defaultHeroHtml).not.toContain("bg-primary text-white");
            expect(defaultHeroHtml).not.toContain("slot-atmosphere");

            const extendedHeroHtml = renderToStaticMarkup(
                <GameHero
                    game={sampleGame}
                    isFollowing={false}
                    onToggleFollow={vi.fn()}
                    extension={validCyberpunkExtension}
                    theme="dark"
                />
            );
            expect(extendedHeroHtml).toContain("var(--game-hero-ambient-glow)");
            expect(extendedHeroHtml).toContain("slot-atmosphere");
            expect(extendedHeroHtml).toContain("cyberpunk-2077-ornament");
            expect(extendedHeroHtml).toContain("Cyberpunk 2077 Hero Widget");
            expect(extendedHeroHtml).toContain("tracking-wider");
            expect(extendedHeroHtml).toContain("JetBrains Mono");

            const sidebarHtml = renderToStaticMarkup(
                <GameSidebar
                    game={sampleGame}
                    extension={validCyberpunkExtension}
                    theme="dark"
                />
            );
            expect(sidebarHtml).not.toContain("bg-primary text-white");
            expect(sidebarHtml).toContain("Cyberpunk 2077 Widget");

            const discussionsHtml = renderToStaticMarkup(
                <GameDiscussionsTab
                    game={sampleGame}
                    posts={[]}
                    communityId="comm-cp"
                    onCreatePost={vi.fn()}
                />
            );
            expect(discussionsHtml).toContain("text-primary-foreground");
            expect(discussionsHtml).not.toContain("bg-primary text-white");
        });
    });
});
