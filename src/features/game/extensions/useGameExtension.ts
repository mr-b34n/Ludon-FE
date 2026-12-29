import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { loadBioFont } from "@/features/profile/bio/fonts";
import { useThemeStore } from "@/shared/store/useThemeStore";
import {
    getCachedGameExtension,
    loadGameExtension,
    resolveGameExtensionManifest,
} from "./registry";
import { buildExtensionThemeStyle } from "./themeStyle";
import type {
    GameExtensionMatchInput,
    GameExtensionThemeMode,
    GamePageExtension,
} from "./types";

const loadedExtensionFonts = new Set<string>();

function ensureExtensionFontsLoaded(extension: GamePageExtension): void {
    const typography = extension.typography;
    if (!typography || loadedExtensionFonts.has(extension.id)) return;
    loadedExtensionFonts.add(extension.id);

    if (typography.titleFontPreset) {
        loadBioFont(typography.titleFontPreset);
    }

    if (typography.loadCustomFont) {
        void typography.loadCustomFont().catch(() => {
            // Silently ignore optional custom font load failures
        });
    }
}

export interface UseGameExtensionResult {
    extension: GamePageExtension | null;
    manifestId: string | null;
    isLoading: boolean;
    theme: GameExtensionThemeMode;
    themeStyle: CSSProperties | undefined;
}

/**
 * Resolves, lazy-loads, and scopes a game page extension for the current route.
 * Never leaks stale themes across game navigations or throws on load failure.
 */
export function useGameExtension(
    input: GameExtensionMatchInput
): UseGameExtensionResult {
    const theme: GameExtensionThemeMode = useThemeStore((state) => state.theme);

    const slugKey = input.slug ?? "";
    const canonicalSlugKey = input.canonicalSlug ?? "";
    const appidKey = input.appid;
    const aliasesKey = input.aliases ? input.aliases.join("\0") : "";

    const manifest = useMemo(
        () =>
            resolveGameExtensionManifest({
                slug: slugKey,
                canonicalSlug: canonicalSlugKey,
                appid: appidKey,
                aliases: aliasesKey ? aliasesKey.split("\0") : undefined,
            }),
        [slugKey, canonicalSlugKey, appidKey, aliasesKey]
    );

    const manifestId = manifest?.id ?? null;

    const [loadedState, setLoadedState] = useState<{
        id: string;
        extension: GamePageExtension | null;
    } | null>(() => {
        if (!manifest) return null;
        const cached = getCachedGameExtension(manifest.id);
        return cached ? { id: manifest.id, extension: cached } : null;
    });

    const cachedExtension = manifest ? getCachedGameExtension(manifest.id) : null;
    const extension =
        manifest && cachedExtension
            ? cachedExtension
            : manifest && loadedState?.id === manifest.id
              ? loadedState.extension
              : null;

    const isLoading = Boolean(manifest && !cachedExtension && loadedState?.id !== manifest.id);

    useEffect(() => {
        if (!manifest) return;

        const alreadyCached = getCachedGameExtension(manifest.id);
        if (alreadyCached) {
            ensureExtensionFontsLoaded(alreadyCached);
            return;
        }

        let cancelled = false;

        void loadGameExtension(manifest).then((resolved) => {
            if (cancelled) return;
            if (resolved) {
                ensureExtensionFontsLoaded(resolved);
            }
            setLoadedState({ id: manifest.id, extension: resolved });
        });

        return () => {
            cancelled = true;
        };
    }, [manifest]);

    const themeStyle = useMemo(
        () => buildExtensionThemeStyle(extension, theme),
        [extension, theme]
    );

    return {
        extension,
        manifestId,
        isLoading,
        theme,
        themeStyle,
    };
}
