import type { ComponentType } from "react";
import type { CommunityData } from "@/features/community/types";
import type { GameData } from "../types";

export type GameExtensionThemeMode = "dark" | "light";

export type HexColor = `#${string}`;

export interface GameExtensionModeTokens {
    primary: HexColor;
    primaryHover: HexColor;
    primaryForeground: HexColor;
    primarySoft: HexColor;
    primaryGlow: string;
    bg?: HexColor;
    surface?: HexColor;
    surfaceHover?: HexColor;
    surfaceInner?: HexColor;
    border?: HexColor;
    borderSubtle?: HexColor;
    borderStrong?: HexColor;
    heroAmbientGlow?: string;
}

export type GameExtensionFontPreset = "fantasy" | "serif" | "mono" | "pixel" | "gothic";

export interface GameExtensionTypography {
    /** Reuses lazy-loaded @fontsource presets via src/features/profile/bio/fonts.ts */
    titleFontPreset?: GameExtensionFontPreset;
    /** Optional bespoke lazy font loader for fonts outside the built-in presets */
    loadCustomFont?: () => Promise<unknown>;
    /** Explicit CSS font-family override for the game hero <h1> title */
    titleFontFamily?: string;
    /** Extra utility classes applied to the game hero <h1> title */
    titleClassName?: string;
}

export interface GameExtensionSlotProps {
    game: GameData;
    theme: GameExtensionThemeMode;
}

export type GameExtensionSlotComponent = ComponentType<GameExtensionSlotProps>;

export interface GameHeroLayoutProps extends GameExtensionSlotProps {
    isFollowing: boolean;
    onToggleFollow: () => void;
    community?: CommunityData | null;
    isCommunityJoined?: boolean;
    isTogglingCommunity?: boolean;
    onCommunityAction?: () => void;
    onOpenCommunity?: () => void;
    extension: GamePageExtension;
}

export type GameHeroLayoutComponent = ComponentType<GameHeroLayoutProps>;

export interface GameExtensionSlots {
    HeroAtmosphere?: GameExtensionSlotComponent;
    HeroTitleOrnament?: GameExtensionSlotComponent;
    HeroWidget?: GameExtensionSlotComponent;
    SidebarWidget?: GameExtensionSlotComponent;
    SidebarLayout?: GameExtensionSlotComponent;
    HeroLayout?: GameHeroLayoutComponent;
    OverviewLead?: GameExtensionSlotComponent;
    OverviewAfterAbout?: GameExtensionSlotComponent;
}

export interface GameExtensionLayoutOptions {
    /** Suppresses the default Gallery section in GameOverviewTab when an extension renders its own gallery in OverviewLead */
    hideOverviewGallery?: boolean;
    /** Suppresses the lead shortDescription paragraph in GameOverviewTab when OverviewLead already displays it */
    hideOverviewShortDescription?: boolean;
}

export interface GamePageExtension {
    id: string;
    name: string;
    themes: Record<GameExtensionThemeMode, GameExtensionModeTokens>;
    typography?: GameExtensionTypography;
    layout?: GameExtensionLayoutOptions;
    slots?: GameExtensionSlots;
}

export interface GameExtensionManifest {
    id: string;
    appids?: readonly number[];
    slugs?: readonly string[];
    load: () => Promise<{ default: GamePageExtension } | GamePageExtension>;
}

export interface GameExtensionMatchInput {
    slug?: string;
    canonicalSlug?: string;
    appid?: number;
    aliases?: readonly string[];
}

/**
 * Identity helper providing strict type inference when authoring a game extension pack.
 */
export function defineGameExtension<T extends GamePageExtension>(extension: T): T {
    return extension;
}
