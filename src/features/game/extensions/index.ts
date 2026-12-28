export {
    defineGameExtension,
    type GameExtensionFontPreset,
    type GameExtensionLayoutOptions,
    type GameExtensionManifest,
    type GameExtensionMatchInput,
    type GameExtensionModeTokens,
    type GameExtensionSlotComponent,
    type GameExtensionSlotProps,
    type GameExtensionSlots,
    type GameExtensionThemeMode,
    type GameExtensionTypography,
    type GameHeroLayoutComponent,
    type GameHeroLayoutProps,
    type GamePageExtension,
    type HexColor,
} from "./types";

export {
    DEFAULT_LUDON_SURFACES,
    FONT_PRESET_FAMILIES,
    buildExtensionThemeStyle,
    resolveExtensionTitleTypography,
} from "./themeStyle";

export {
    WCAG_MIN_BODY_BG_CONTRAST,
    WCAG_MIN_TEXT_CONTRAST,
    WCAG_MIN_UI_CONTRAST,
    getContrastRatio,
    getRelativeLuminance,
    isValidHexColor,
    parseHexToRgb,
    validateGameExtension,
    validateRegistryManifests,
} from "./validateExtension";

export {
    GAME_EXTENSION_REGISTRY,
    clearGameExtensionCache,
    getCachedGameExtension,
    loadGameExtension,
    normalizeGameSlug,
    resolveGameExtensionManifest,
} from "./registry";

export { useGameExtension, type UseGameExtensionResult } from "./useGameExtension";

export {
    ExtensionSlot,
    ExtensionSlotErrorBoundary,
    type ExtensionSlotProps,
} from "./ExtensionSlot";
