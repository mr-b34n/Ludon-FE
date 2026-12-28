import type {
    GameExtensionManifest,
    GameExtensionMatchInput,
    GamePageExtension,
} from "./types";
import { validateGameExtension } from "./validateExtension";

/**
 * Central registry of lazy-loaded game page extensions.
 *
 * Add new packs under `./packs/<slug>/` and append their manifest here.
 * Keep this file lightweight so unthemed game pages never download pack chunks.
 */
export const GAME_EXTENSION_REGISTRY: readonly GameExtensionManifest[] = [
    {
        id: "hollow-knight",
        appids: [367520],
        slugs: ["hollow-knight"],
        load: () => import("./packs/hollow-knight"),
    },
];

const extensionCache = new Map<string, GamePageExtension>();
const inFlightLoads = new Map<string, Promise<GamePageExtension | null>>();

export function normalizeGameSlug(slug?: string): string {
    return (slug || "").trim().toLowerCase();
}

function isPositiveInteger(value: unknown): value is number {
    return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/**
 * Resolves the matching extension manifest for a game.
 * Priority: appid -> canonicalSlug -> slug -> aliases.
 */
export function resolveGameExtensionManifest(
    input: GameExtensionMatchInput,
    registry: readonly GameExtensionManifest[] = GAME_EXTENSION_REGISTRY
): GameExtensionManifest | null {
    if (registry.length === 0) return null;

    if (isPositiveInteger(input.appid)) {
        const byAppid = registry.find((m) => m.appids?.includes(input.appid as number));
        if (byAppid) return byAppid;
    }

    const candidates: string[] = [];
    const pushUnique = (value?: string) => {
        const normalized = normalizeGameSlug(value);
        if (normalized && !candidates.includes(normalized)) {
            candidates.push(normalized);
        }
    };

    pushUnique(input.canonicalSlug);
    pushUnique(input.slug);
    if (input.aliases) {
        for (const alias of input.aliases) {
            pushUnique(alias);
        }
    }

    for (const candidate of candidates) {
        const bySlug = registry.find((m) =>
            m.slugs?.some((s) => normalizeGameSlug(s) === candidate)
        );
        if (bySlug) return bySlug;
    }

    return null;
}

export function getCachedGameExtension(id: string): GamePageExtension | null {
    return extensionCache.get(id) ?? null;
}

/**
 * Clears loaded and in-flight extension caches (primarily for unit tests).
 */
export function clearGameExtensionCache(): void {
    extensionCache.clear();
    inFlightLoads.clear();
}

function unwrapExtensionModule(
    mod: { default: GamePageExtension } | GamePageExtension
): GamePageExtension | null {
    if (!mod || typeof mod !== "object") return null;
    if ("default" in mod && mod.default && typeof mod.default === "object") {
        return mod.default;
    }
    return mod as GamePageExtension;
}

/**
 * Lazy-loads and caches a game extension pack with in-flight deduplication and graceful error handling.
 */
export async function loadGameExtension(
    manifest: GameExtensionManifest
): Promise<GamePageExtension | null> {
    const cached = extensionCache.get(manifest.id);
    if (cached) return cached;

    const existingPromise = inFlightLoads.get(manifest.id);
    if (existingPromise) return existingPromise;

    const loadPromise = (async (): Promise<GamePageExtension | null> => {
        try {
            const mod = await manifest.load();
            const ext = unwrapExtensionModule(mod);

            if (!ext || ext.id !== manifest.id) {
                if (import.meta.env.DEV) {
                    console.warn(
                        `[game-extensions] Manifest "${manifest.id}" resolved an invalid extension or mismatched id ("${ext?.id ?? "null"}").`
                    );
                }
                return null;
            }

            if (import.meta.env.DEV) {
                const violations = validateGameExtension(ext);
                if (violations.length > 0) {
                    console.warn(
                        `[game-extensions] Validation warnings for "${manifest.id}":\n- ${violations.join("\n- ")}`
                    );
                }
            }

            extensionCache.set(manifest.id, ext);
            return ext;
        } catch (err) {
            if (import.meta.env.DEV) {
                console.warn(
                    `[game-extensions] Failed to load extension "${manifest.id}":`,
                    err
                );
            }
            return null;
        } finally {
            inFlightLoads.delete(manifest.id);
        }
    })();

    inFlightLoads.set(manifest.id, loadPromise);
    return loadPromise;
}
