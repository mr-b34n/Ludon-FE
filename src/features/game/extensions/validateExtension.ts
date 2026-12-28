import { DEFAULT_LUDON_SURFACES } from "./themeStyle";
import type {
    GameExtensionManifest,
    GameExtensionModeTokens,
    GameExtensionThemeMode,
    GamePageExtension,
} from "./types";

const KEBAB_CASE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const REQUIRED_HEX_FIELDS = [
    "primary",
    "primaryHover",
    "primaryForeground",
    "primarySoft",
] as const;

const OPTIONAL_HEX_FIELDS = [
    "bg",
    "surface",
    "surfaceHover",
    "surfaceInner",
    "border",
    "borderSubtle",
    "borderStrong",
] as const;

const THEME_MODES: readonly GameExtensionThemeMode[] = ["dark", "light"];

export const WCAG_MIN_TEXT_CONTRAST = 4.5;
export const WCAG_MIN_UI_CONTRAST = 3.0;
export const WCAG_MIN_BODY_BG_CONTRAST = 7.0;

export function isValidHexColor(value: string): boolean {
    return typeof value === "string" && HEX_COLOR_RE.test(value.trim());
}

export function parseHexToRgb(hex: string): [number, number, number] | null {
    if (!isValidHexColor(hex)) return null;
    const raw = hex.trim().slice(1);
    const full =
        raw.length === 3
            ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`
            : raw;

    const r = Number.parseInt(full.slice(0, 2), 16);
    const g = Number.parseInt(full.slice(2, 4), 16);
    const b = Number.parseInt(full.slice(4, 6), 16);
    return [r, g, b];
}

function linearizeChannel(channel: number): number {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * Computes WCAG 2.1 relative luminance for a `#RGB` or `#RRGGBB` hex color.
 */
export function getRelativeLuminance(hex: string): number {
    const rgb = parseHexToRgb(hex);
    if (!rgb) {
        throw new Error(`Invalid hex color: "${hex}"`);
    }
    const [r, g, b] = rgb;
    return 0.2126 * linearizeChannel(r) + 0.7152 * linearizeChannel(g) + 0.0722 * linearizeChannel(b);
}

/**
 * Computes WCAG 2.1 contrast ratio (1..21) between two hex colors.
 */
export function getContrastRatio(hexA: string, hexB: string): number {
    const lumA = getRelativeLuminance(hexA);
    const lumB = getRelativeLuminance(hexB);
    const lighter = Math.max(lumA, lumB);
    const darker = Math.min(lumA, lumB);
    return (lighter + 0.05) / (darker + 0.05);
}

function validateModeTokens(
    extensionId: string,
    mode: GameExtensionThemeMode,
    tokens: GameExtensionModeTokens | undefined
): string[] {
    const errors: string[] = [];
    const prefix = `[${extensionId}.${mode}]`;

    if (!tokens || typeof tokens !== "object") {
        return [`${prefix} Missing theme token object.`];
    }

    const validHex = new Set<string>();

    for (const field of REQUIRED_HEX_FIELDS) {
        const value = tokens[field];
        if (!isValidHexColor(value)) {
            errors.push(`${prefix} "${field}" must be a valid #RGB or #RRGGBB hex color (got "${String(value)}").`);
        } else {
            validHex.add(field);
        }
    }

    for (const field of OPTIONAL_HEX_FIELDS) {
        const value = tokens[field];
        if (value === undefined) continue;
        if (!isValidHexColor(value)) {
            errors.push(`${prefix} Optional "${field}" must be a valid #RGB or #RRGGBB hex color (got "${String(value)}").`);
        } else {
            validHex.add(field);
        }
    }

    const defaults = DEFAULT_LUDON_SURFACES[mode];
    const effectiveBg = validHex.has("bg") && tokens.bg ? tokens.bg : defaults.bg;

    if (validHex.has("primary") && validHex.has("primaryForeground")) {
        const ratio = getContrastRatio(tokens.primary, tokens.primaryForeground);
        if (ratio < WCAG_MIN_TEXT_CONTRAST) {
            errors.push(
                `${prefix} Contrast between primary (${tokens.primary}) and primaryForeground (${tokens.primaryForeground}) is ${ratio.toFixed(2)}:1 (min ${WCAG_MIN_TEXT_CONTRAST}:1).`
            );
        }
    }

    if (validHex.has("primaryHover") && validHex.has("primaryForeground")) {
        const ratio = getContrastRatio(tokens.primaryHover, tokens.primaryForeground);
        if (ratio < WCAG_MIN_TEXT_CONTRAST) {
            errors.push(
                `${prefix} Contrast between primaryHover (${tokens.primaryHover}) and primaryForeground (${tokens.primaryForeground}) is ${ratio.toFixed(2)}:1 (min ${WCAG_MIN_TEXT_CONTRAST}:1).`
            );
        }
    }

    if (validHex.has("primary")) {
        const ratio = getContrastRatio(tokens.primary, effectiveBg);
        if (ratio < WCAG_MIN_UI_CONTRAST) {
            errors.push(
                `${prefix} Contrast between primary (${tokens.primary}) and bg (${effectiveBg}) is ${ratio.toFixed(2)}:1 (min ${WCAG_MIN_UI_CONTRAST}:1).`
            );
        }
    }

    if (validHex.has("bg") && tokens.bg) {
        const ratio = getContrastRatio(tokens.bg, defaults.text);
        if (ratio < WCAG_MIN_BODY_BG_CONTRAST) {
            errors.push(
                `${prefix} Contrast between overridden bg (${tokens.bg}) and default text (${defaults.text}) is ${ratio.toFixed(2)}:1 (min ${WCAG_MIN_BODY_BG_CONTRAST}:1).`
            );
        }
    }

    if (validHex.has("surface") && tokens.surface) {
        const ratio = getContrastRatio(tokens.surface, defaults.text);
        if (ratio < WCAG_MIN_TEXT_CONTRAST) {
            errors.push(
                `${prefix} Contrast between overridden surface (${tokens.surface}) and default text (${defaults.text}) is ${ratio.toFixed(2)}:1 (min ${WCAG_MIN_TEXT_CONTRAST}:1).`
            );
        }
    }

    return errors;
}

/**
 * Validates a loaded GamePageExtension against schema, hex format, and WCAG 2.1 contrast rules.
 * Returns an array of human-readable error strings (empty array means valid).
 */
export function validateGameExtension(extension: GamePageExtension): string[] {
    const errors: string[] = [];

    if (!extension || typeof extension !== "object") {
        return ["Extension must be a non-null object."];
    }

    const label = extension.id || "<unknown>";

    if (!extension.id || !KEBAB_CASE_RE.test(extension.id)) {
        errors.push(`[${label}] Extension "id" must be non-empty kebab-case.`);
    }

    if (!extension.name || !extension.name.trim()) {
        errors.push(`[${label}] Extension "name" must be non-empty.`);
    }

    if (!extension.themes || typeof extension.themes !== "object") {
        errors.push(`[${label}] Extension "themes" must define both "dark" and "light" modes.`);
        return errors;
    }

    for (const mode of THEME_MODES) {
        errors.push(...validateModeTokens(label, mode, extension.themes[mode]));
    }

    return errors;
}

/**
 * Validates registry manifests for valid IDs, matchers, and uniqueness across all entries.
 */
export function validateRegistryManifests(
    manifests: readonly GameExtensionManifest[]
): string[] {
    const errors: string[] = [];
    const seenIds = new Set<string>();
    const seenAppids = new Map<number, string>();
    const seenSlugs = new Map<string, string>();

    for (const manifest of manifests) {
        const id = manifest.id || "<unknown>";

        if (!manifest.id || !KEBAB_CASE_RE.test(manifest.id)) {
            errors.push(`[${id}] Manifest "id" must be non-empty kebab-case.`);
        } else if (seenIds.has(manifest.id)) {
            errors.push(`[${id}] Duplicate manifest id "${manifest.id}".`);
        } else {
            seenIds.add(manifest.id);
        }

        const appids = manifest.appids ?? [];
        const slugs = manifest.slugs ?? [];

        if (appids.length === 0 && slugs.length === 0) {
            errors.push(`[${id}] Manifest must declare at least one appid or slug.`);
        }

        for (const appid of appids) {
            if (!Number.isInteger(appid) || appid <= 0) {
                errors.push(`[${id}] AppID must be a positive integer (got ${String(appid)}).`);
                continue;
            }
            const existing = seenAppids.get(appid);
            if (existing) {
                errors.push(`[${id}] Duplicate appid ${appid} (already claimed by "${existing}").`);
            } else {
                seenAppids.set(appid, id);
            }
        }

        for (const slug of slugs) {
            if (typeof slug !== "string" || !slug.trim() || slug !== slug.trim().toLowerCase()) {
                errors.push(`[${id}] Slug must be a trimmed non-empty lowercase string (got "${String(slug)}").`);
                continue;
            }
            const existing = seenSlugs.get(slug);
            if (existing) {
                errors.push(`[${id}] Duplicate slug "${slug}" (already claimed by "${existing}").`);
            } else {
                seenSlugs.set(slug, id);
            }
        }
    }

    return errors;
}
