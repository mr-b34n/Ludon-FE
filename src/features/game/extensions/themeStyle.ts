import type { CSSProperties } from "react";
import type {
    GameExtensionFontPreset,
    GameExtensionThemeMode,
    GamePageExtension,
} from "./types";

export const DEFAULT_LUDON_SURFACES: Record<
    GameExtensionThemeMode,
    { bg: string; surface: string; text: string }
> = {
    dark: {
        bg: "#090B0E",
        surface: "#111419",
        text: "#EDF0F3",
    },
    light: {
        bg: "#F4F6F8",
        surface: "#FFFFFF",
        text: "#111827",
    },
};

export const FONT_PRESET_FAMILIES: Record<GameExtensionFontPreset, string> = {
    fantasy: "'Cinzel', Georgia, serif",
    serif: "'Merriweather', Georgia, serif",
    mono: "'JetBrains Mono', ui-monospace, monospace",
    pixel: "'Press Start 2P', monospace",
    gothic: "'UnifrakturMaguntia', 'Cinzel', serif",
};

type CssCustomPropertyMap = CSSProperties & Record<`--${string}`, string>;

/**
 * Converts a game extension's active theme tokens into scoped CSS custom properties.
 * Emits both `--app-*` and `--color-*` prefixes so Tailwind v4 utilities and custom CSS stay in sync.
 */
export function buildExtensionThemeStyle(
    extension: GamePageExtension | null | undefined,
    mode: GameExtensionThemeMode
): CSSProperties | undefined {
    if (!extension) return undefined;

    const tokens = extension.themes[mode];
    if (!tokens) return undefined;

    const style: CssCustomPropertyMap = {
        "--app-primary": tokens.primary,
        "--app-primary-text": tokens.primary,
        "--color-primary": tokens.primary,
        "--app-primary-hover": tokens.primaryHover,
        "--color-primary-hover": tokens.primaryHover,
        "--app-primary-foreground": tokens.primaryForeground,
        "--color-primary-foreground": tokens.primaryForeground,
        "--app-primary-soft": tokens.primarySoft,
        "--color-primary-soft": tokens.primarySoft,
        "--app-primary-glow": tokens.primaryGlow,
        "--color-primary-glow": tokens.primaryGlow,
    };

    if (tokens.bg) {
        style["--app-bg"] = tokens.bg;
        style["--color-bg"] = tokens.bg;
        style["--color-background"] = tokens.bg;
    }

    if (tokens.surface) {
        style["--app-surface"] = tokens.surface;
        style["--color-surface"] = tokens.surface;
    }

    if (tokens.surfaceHover) {
        style["--app-surface-hover"] = tokens.surfaceHover;
        style["--color-surface-hover"] = tokens.surfaceHover;
        style["--color-surface-raised"] = tokens.surfaceHover;
    }

    if (tokens.surfaceInner) {
        style["--app-surface-inner"] = tokens.surfaceInner;
        style["--color-surface-inner"] = tokens.surfaceInner;
    }

    if (tokens.border) {
        style["--app-border"] = tokens.border;
        style["--color-border"] = tokens.border;
    }

    if (tokens.borderSubtle) {
        style["--app-border-subtle"] = tokens.borderSubtle;
        style["--color-border-subtle"] = tokens.borderSubtle;
    }

    if (tokens.borderStrong) {
        style["--app-border-strong"] = tokens.borderStrong;
        style["--color-border-strong"] = tokens.borderStrong;
    }

    if (tokens.heroAmbientGlow) {
        style["--game-hero-ambient-glow"] = tokens.heroAmbientGlow;
    }

    return style;
}

/**
 * Resolves optional display typography style and classes for the game hero <h1> title.
 */
export function resolveExtensionTitleTypography(
    extension: GamePageExtension | null | undefined
): { style?: CSSProperties; className?: string } {
    const typography = extension?.typography;
    if (!typography) return {};

    const fontFamily =
        typography.titleFontFamily ??
        (typography.titleFontPreset ? FONT_PRESET_FAMILIES[typography.titleFontPreset] : undefined);

    return {
        style: fontFamily ? { fontFamily } : undefined,
        className: typography.titleClassName,
    };
}
