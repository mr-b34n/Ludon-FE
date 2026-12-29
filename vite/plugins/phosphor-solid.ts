import { createHash } from "node:crypto";
import type { Plugin } from "vite";

/**
 * Stroke-only UI icons whose Phosphor `fill` variant adds an inner fill (e.g. MagnifyingGlass)
 * or wraps the glyph in a solid square/circle badge (e.g. X, Plus, Check, Arrows, Text*).
 * Using their `bold` variant keeps them crisp and consistent.
 */
const BOLD_PREFERRED_ICONS = new Set([
    "ArrowBendUpLeft",
    "ArrowClockwise",
    "ArrowCounterClockwise",
    "ArrowDown",
    "ArrowElbowDownRight",
    "ArrowLeft",
    "ArrowRight",
    "ArrowSquareOut",
    "ArrowUp",
    "ArrowsOut",
    "At",
    "CaretLeft",
    "CaretRight",
    "Check",
    "Checks",
    "CircleNotch",
    "ClockCounterClockwise",
    "Code",
    "Crop",
    "Crosshair",
    "DotsThree",
    "DotsThreeVertical",
    "DownloadSimple",
    "Eraser",
    "Hash",
    "Link",
    "LinuxLogo",
    "List",
    "ListBullets",
    "ListNumbers",
    "MagnifyingGlass",
    "MagnifyingGlassMinus",
    "MagnifyingGlassPlus",
    "Minus",
    "Paperclip",
    "Plus",
    "Quotes",
    "Shuffle",
    "SignIn",
    "SignOut",
    "SlidersHorizontal",
    "TextAlignCenter",
    "TextAlignLeft",
    "TextAlignRight",
    "TextB",
    "TextItalic",
    "TextStrikethrough",
    "TextT",
    "X",
]);

/**
 * Icons that intentionally switch between two weights at runtime (e.g. active fill vs
 * inactive regular, or solid vote triangle vs bold chevron).
 */
const MULTI_WEIGHT_ICONS: Record<string, string[]> = {
    Archive: ["fill", "regular"],
    ArrowsClockwise: ["fill", "regular"],
    BookmarkSimple: ["fill", "regular"],
    Bug: ["fill", "regular"],
    Buildings: ["fill", "regular"],
    CaretDown: ["fill", "bold"],
    CaretUp: ["fill", "bold"],
    CheckCircle: ["fill", "regular"],
    ClipboardText: ["fill", "regular"],
    Cloud: ["fill", "regular"],
    Cpu: ["fill", "regular"],
    Database: ["fill", "regular"],
    DiscordLogo: ["fill", "regular"],
    EnvelopeSimple: ["fill", "regular"],
    Flag: ["fill", "regular"],
    GameController: ["fill", "regular"],
    Globe: ["fill", "regular"],
    Medal: ["fill", "regular"],
    Megaphone: ["fill", "regular"],
    Moon: ["fill", "regular"],
    PaperPlaneRight: ["fill", "regular"],
    Pause: ["fill", "regular"],
    PauseCircle: ["fill", "regular"],
    Play: ["fill", "regular"],
    PlayCircle: ["fill", "regular"],
    Pulse: ["fill", "regular"],
    ShieldCheck: ["fill", "regular"],
    ShieldWarning: ["fill", "regular"],
    SidebarSimple: ["fill", "regular"],
    Sun: ["fill", "regular"],
    Translate: ["fill", "regular"],
    Trash: ["fill", "regular"],
    Users: ["fill", "regular"],
    WarningCircle: ["fill", "regular"],
    WifiHigh: ["fill", "regular"],
    XCircle: ["fill", "regular"],
};

/**
 * Extracts `[weight, expr]` entries from a Phosphor `dist/defs/<Icon>.es.js` file
 * using bracket-balanced scanning and keeps only the active weight(s),
 * eliminating ~80% of unused SVG path data from the bundle.
 */
function prunePhosphorDefModule(code: string, iconName: string): string | null {
    const mapStart = code.indexOf("new Map([");
    if (mapStart === -1) return null;

    const arrayStart = code.indexOf("[", mapStart);
    if (arrayStart === -1) return null;

    // Locate matching closing `]` of the outer Map entries array
    let depth = 0;
    let inStr: string | null = null;
    let escaped = false;
    let arrayEnd = -1;
    const entries: Array<{ weight: string; valueExpr: string }> = [];

    let entryStart = -1;
    for (let i = arrayStart; i < code.length; i++) {
        const ch = code[i];
        if (inStr) {
            if (escaped) {
                escaped = false;
            } else if (ch === "\\") {
                escaped = true;
            } else if (ch === inStr) {
                inStr = null;
            }
            continue;
        }
        if (ch === '"' || ch === "'" || ch === "`") {
            inStr = ch;
            continue;
        }
        if (ch === "[") {
            depth++;
            if (depth === 2) entryStart = i;
        } else if (ch === "]") {
            if (depth === 2 && entryStart !== -1) {
                const slice = code.slice(entryStart + 1, i).trim();
                const m = slice.match(/^["'](\w+)["']\s*,\s*([\s\S]+)$/);
                if (m) {
                    entries.push({ weight: m[1], valueExpr: m[2].trim() });
                }
                entryStart = -1;
            }
            depth--;
            if (depth === 0) {
                arrayEnd = i;
                break;
            }
        }
    }

    if (arrayEnd === -1 || entries.length === 0) return null;

    const prefix = code.slice(0, mapStart);
    const suffix = code.slice(arrayEnd + 2); // skip `])`

    const multiWeights = MULTI_WEIGHT_ICONS[iconName];
    if (multiWeights) {
        const kept = entries.filter((e) => multiWeights.includes(e.weight));
        if (kept.length > 0) {
            const pairs = kept.map((e) => `["${e.weight}", ${e.valueExpr}]`).join(", ");
            return `${prefix}new Map([${pairs}])${suffix}`;
        }
    }

    const preferredWeight = BOLD_PREFERRED_ICONS.has(iconName) ? "bold" : "fill";
    const chosen =
        entries.find((e) => e.weight === preferredWeight) ??
        entries.find((e) => e.weight === "fill") ??
        entries[0];

    // Map both "fill" and "bold" (or requested preferred) to the same chosen element
    // without duplicating the SVG element expression in the bundle.
    return (
        `${prefix}(() => {\n` +
        `  const _el = ${chosen.valueExpr};\n` +
        `  return /* @__PURE__ */ new Map([["fill", _el], ["bold", _el], ["regular", _el]]);\n` +
        `})()${suffix}`
    );
}

const PLUGIN_CONFIG_HASH = createHash("sha256")
    .update(JSON.stringify([[...BOLD_PREFERRED_ICONS].sort(), MULTI_WEIGHT_ICONS]))
    .digest("hex")
    .slice(0, 8);

/**
 * Vite / Rolldown plugin that strips unused Phosphor icon weights at compile time,
 * reducing `@phosphor-icons/react` bundle size by ~80% while ensuring stroke-only
 * icons render crisply without boxed backgrounds.
 */
export function phosphorSolidPlugin(): Plugin {
    return {
        // Include a hash of the icon config so Vite busts `optimizeDeps` & browser
        // `immutable` caches whenever the icon weight rules change.
        name: `ludon-phosphor-solid-pruner-${PLUGIN_CONFIG_HASH}`,
        enforce: "pre",
        transform(code, id) {
            const normalized = id.replace(/\\/g, "/");
            const match = normalized.match(
                /@phosphor-icons\/react\/dist\/defs\/([A-Za-z0-9]+)\.es\.js$/
            );
            if (!match) return null;
            const pruned = prunePhosphorDefModule(code, match[1]);
            if (!pruned) return null;
            return { code: pruned, map: null };
        },
    };
}
