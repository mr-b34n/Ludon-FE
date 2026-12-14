import type {
    SquadDto,
    SquadGameSummaryDto,
    SquadStatus,
    SquadThemeColor,
    SquadVoiceChannel,
} from "@/shared/api/types";
import { translate, type TranslateFn } from "@/shared/hooks/useTranslate";

export const SQUAD_REGIONS = ["ALL", "SEA", "VN", "ASIA", "NA", "EU"] as const;
export type SquadRegion = (typeof SQUAD_REGIONS)[number];

export type SquadVoiceOption = "none" | "game" | "discord";
export type ResolvedVoiceChannel = "game" | "discord" | "both" | "any" | null;

export interface ParsedSquadVoiceMeta {
    channel: ResolvedVoiceChannel;
    label: string | null;
    cleanDescription: string | null;
}

const VOICE_MARKER_REGEX = /^\[voice:(discord|game|both)\]\s*/i;

const ALLOWED_DISCORD_HOSTS = new Set([
    "discord.gg",
    "www.discord.gg",
    "discord.com",
    "www.discord.com",
    "discordapp.com",
    "www.discordapp.com",
]);
const DISCORD_GG_PATH_REGEX = /^\/[A-Za-z0-9-_]+$/;
const DISCORD_COM_PATH_REGEX = /^\/(invite\/[A-Za-z0-9-_]+|channels\/[0-9]+(?:\/[0-9]+)*)$/;

export function normalizeDiscordInviteUrl(raw?: string | null): string | null {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    const withProtocol = /^https?:\/\//i.test(trimmed)
        ? trimmed.replace(/^http:\/\//i, "https://")
        : `https://${trimmed}`;

    let parsed: URL;
    try {
        parsed = new URL(withProtocol);
    } catch {
        return null;
    }

    if (parsed.protocol !== "https:") return null;

    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_DISCORD_HOSTS.has(host)) return null;

    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    const isGgHost = host === "discord.gg" || host === "www.discord.gg";
    const validPath = isGgHost
        ? DISCORD_GG_PATH_REGEX.test(cleanPath)
        : DISCORD_COM_PATH_REGEX.test(cleanPath);

    if (!validPath) return null;

    return `https://${host.replace(/^www\./, "")}${cleanPath}`;
}

export function isValidDiscordInviteInput(raw: string): boolean {
    if (!raw.trim()) return true;
    return normalizeDiscordInviteUrl(raw) !== null;
}

export function encodeSquadVoiceMeta(voice: SquadVoiceOption): string | undefined {
    if (voice === "none") return undefined;
    return `[voice:${voice}]`;
}

export function parseSquadVoiceMeta(
    micRequired: boolean,
    description?: string | null,
    t: TranslateFn = translate,
    voiceChannel?: SquadVoiceChannel | null
): ParsedSquadVoiceMeta {
    const raw = (description ?? "").trim();
    const match = raw.match(VOICE_MARKER_REGEX);
    const cleaned = raw.replace(VOICE_MARKER_REGEX, "").trim();
    const cleanDescription = cleaned.length > 0 ? cleaned : null;

    if (voiceChannel === "none" || (!micRequired && !voiceChannel)) {
        return { channel: null, label: null, cleanDescription };
    }

    const resolvedChannel =
        voiceChannel ??
        (match ? (match[1].toLowerCase() as "discord" | "game" | "both") : null);

    if (resolvedChannel === "discord") {
        return { channel: "discord", label: t("squad.voice.discord"), cleanDescription };
    }
    if (resolvedChannel === "game") {
        return { channel: "game", label: t("squad.voice.inGame"), cleanDescription };
    }
    if (resolvedChannel === "both") {
        return { channel: "both", label: t("squad.voice.both"), cleanDescription };
    }
    return { channel: "any", label: t("squad.voice.mic"), cleanDescription };
}

export interface GameCatalogEntry {
    slug: string;
    name: string;
}

export interface SquadThemePalette {
    id: SquadThemeColor;
    gradientClass: string;
    accentClass: string;
    glowClass: string;
    swatchClass: string;
}

export type SquadGameVisual = SquadThemePalette;

export interface GameRailItem {
    key: string;
    label: string;
    gameQuery: string;
    count: number;
    accentClass: string;
}

export interface SlotTelemetry {
    mode: "pips" | "bar";
    filled: number;
    total: number;
    fillPercent: number;
    isFull: boolean;
    isClosed: boolean;
}

export interface SquadClientFilters {
    game?: string | null;
    status?: "" | SquadStatus;
    region?: string;
    voiceChannel?: "" | SquadVoiceOption;
    query?: string;
}

export const SQUAD_THEME_PALETTES: readonly SquadThemePalette[] = [
    {
        id: "blue",
        gradientClass: "from-[#C9E2FF] via-[#DCEBFF] to-[#EDF5FF] dark:from-[#12386b] dark:via-[#0e2242] dark:to-[#0a101d]",
        accentClass: "bg-sky-400",
        glowClass: "from-sky-400/20 via-blue-500/8 to-transparent dark:from-sky-400/30 dark:via-blue-600/10 dark:to-transparent",
        swatchClass: "bg-sky-500",
    },
    {
        id: "emerald",
        gradientClass: "from-[#C4F0DF] via-[#D8F6EA] to-[#ECFBF5] dark:from-[#0e473f] dark:via-[#0d2b29] dark:to-[#0a1216]",
        accentClass: "bg-emerald-400",
        glowClass: "from-emerald-400/20 via-teal-500/8 to-transparent dark:from-emerald-400/30 dark:via-teal-600/10 dark:to-transparent",
        swatchClass: "bg-emerald-500",
    },
    {
        id: "rose",
        gradientClass: "from-[#FAD1DF] via-[#FCE1EA] to-[#FDF0F5] dark:from-[#571932] dark:via-[#311323] dark:to-[#110d16]",
        accentClass: "bg-rose-400",
        glowClass: "from-rose-400/20 via-pink-500/8 to-transparent dark:from-rose-400/30 dark:via-pink-600/10 dark:to-transparent",
        swatchClass: "bg-rose-500",
    },
    {
        id: "violet",
        gradientClass: "from-[#DFD3FF] via-[#EAE2FF] to-[#F4F0FF] dark:from-[#3d1f6e] dark:via-[#241542] dark:to-[#0f0d1c]",
        accentClass: "bg-violet-400",
        glowClass: "from-violet-400/20 via-purple-500/8 to-transparent dark:from-violet-400/35 dark:via-purple-600/10 dark:to-transparent",
        swatchClass: "bg-violet-500",
    },
    {
        id: "amber",
        gradientClass: "from-[#FCE0B4] via-[#FDECCF] to-[#FEF6E8] dark:from-[#59370e] dark:via-[#31200f] dark:to-[#121014]",
        accentClass: "bg-amber-400",
        glowClass: "from-amber-400/20 via-orange-500/8 to-transparent dark:from-amber-400/30 dark:via-orange-600/10 dark:to-transparent",
        swatchClass: "bg-amber-500",
    },
    {
        id: "cyan",
        gradientClass: "from-[#BFEFF7] via-[#D6F5FA] to-[#EBFBFD] dark:from-[#0c4259] dark:via-[#0d2638] dark:to-[#0a1018]",
        accentClass: "bg-cyan-400",
        glowClass: "from-cyan-400/20 via-sky-500/8 to-transparent dark:from-cyan-400/30 dark:via-sky-600/10 dark:to-transparent",
        swatchClass: "bg-cyan-500",
    },
    {
        id: "indigo",
        gradientClass: "from-[#D2DBFF] via-[#E2E8FF] to-[#F0F3FF] dark:from-[#272f6e] dark:via-[#191f47] dark:to-[#0d0f1d]",
        accentClass: "bg-indigo-400",
        glowClass: "from-indigo-400/20 via-blue-500/8 to-transparent dark:from-indigo-400/30 dark:via-blue-600/10 dark:to-transparent",
        swatchClass: "bg-indigo-500",
    },
    {
        id: "teal",
        gradientClass: "from-[#C0EFE8] via-[#D6F5F0] to-[#ECFAF8] dark:from-[#124538] dark:via-[#0e2924] dark:to-[#0a1114]",
        accentClass: "bg-teal-400",
        glowClass: "from-teal-400/20 via-emerald-500/8 to-transparent dark:from-teal-400/30 dark:via-emerald-600/10 dark:to-transparent",
        swatchClass: "bg-teal-500",
    },
];

const THEME_PALETTE_MAP = new Map<SquadThemeColor, SquadThemePalette>(
    SQUAD_THEME_PALETTES.map((p) => [p.id, p])
);

export function hasAlphanumericText(value: string): boolean {
    return /[\p{L}\p{N}]/u.test(value.trim());
}

export function normalizeGameKey(value: string): string {
    return value.trim().toLowerCase();
}

export function toGameSlug(name: string): string {
    const ascii = name
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    if (ascii) return ascii;
    return name.trim().toLowerCase().replace(/\s+/g, "-").slice(0, 120);
}

function hashString(input: string): number {
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
        hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
    }
    return hash;
}

export function resolveSquadGameVisual(
    gameName: string,
    gameSlug?: string | null,
    themeColor?: SquadThemeColor | null
): SquadGameVisual {
    if (themeColor) {
        const explicit = THEME_PALETTE_MAP.get(themeColor);
        if (explicit) return explicit;
    }

    const slugKey = gameSlug ? normalizeGameKey(gameSlug) : "";
    const nameKey = normalizeGameKey(gameName);
    const paletteIndex = hashString(slugKey || nameKey || "ludon") % SQUAD_THEME_PALETTES.length;
    return SQUAD_THEME_PALETTES[paletteIndex];
}

export function extractGameRailItems(squads: readonly SquadDto[]): GameRailItem[] {
    const grouped = new Map<string, GameRailItem>();

    for (const squad of squads) {
        const key = normalizeGameKey(squad.gameSlug || squad.gameName);
        if (!key) continue;

        const existing = grouped.get(key);
        if (existing) {
            existing.count += 1;
            continue;
        }

        const visual = resolveSquadGameVisual(squad.gameName, squad.gameSlug, squad.themeColor);
        grouped.set(key, {
            key,
            label: squad.gameName.trim(),
            gameQuery: squad.gameSlug?.trim() || squad.gameName.trim(),
            count: 1,
            accentClass: visual.accentClass,
        });
    }

    return Array.from(grouped.values()).sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return a.label.localeCompare(b.label);
    });
}

export function mapGameSummaryToRailItems(
    summary: readonly SquadGameSummaryDto[]
): GameRailItem[] {
    return summary.map((item) => {
        const visual = resolveSquadGameVisual(item.label, item.gameQuery, item.themeColor);
        return {
            key: item.key,
            label: item.label,
            gameQuery: item.gameQuery,
            count: item.count,
            accentClass: visual.accentClass,
        };
    });
}

export function buildSlotTelemetry(
    memberCount: number,
    maxMembers: number,
    status: SquadStatus
): SlotTelemetry {
    const total = Math.max(1, maxMembers);
    const filled = Math.max(0, Math.min(total, memberCount));
    const fillPercent = Math.min(100, Math.round((filled / total) * 100));

    return {
        mode: total <= 8 ? "pips" : "bar",
        filled,
        total,
        fillPercent,
        isFull: status === "full" || filled >= total,
        isClosed: status === "closed",
    };
}

export function filterSquadsClientSide(
    squads: readonly SquadDto[],
    filters: SquadClientFilters
): SquadDto[] {
    const gameNeedle = filters.game ? normalizeGameKey(filters.game) : "";
    const queryNeedle = filters.query ? filters.query.trim().toLowerCase() : "";
    const regionFilter = filters.region && filters.region !== "ALL" ? filters.region : "";
    const statusFilter = filters.status || "";
    const voiceFilter = filters.voiceChannel || "";

    return squads.filter((squad) => {
        if (gameNeedle) {
            const slugMatch = squad.gameSlug && normalizeGameKey(squad.gameSlug) === gameNeedle;
            const nameMatch = normalizeGameKey(squad.gameName) === gameNeedle;
            if (!slugMatch && !nameMatch) return false;
        }
        if (statusFilter && squad.status !== statusFilter) return false;
        if (regionFilter && squad.region !== regionFilter) return false;
        if (voiceFilter) {
            const { channel } = parseSquadVoiceMeta(
                squad.micRequired,
                squad.description,
                translate,
                squad.voiceChannel
            );
            if (voiceFilter === "none" && channel !== null) return false;
            if (voiceFilter === "game" && channel !== "game" && channel !== "both") return false;
            if (voiceFilter === "discord" && channel !== "discord" && channel !== "both") return false;
        }
        if (queryNeedle) {
            const { cleanDescription } = parseSquadVoiceMeta(
                squad.micRequired,
                squad.description,
                translate,
                squad.voiceChannel
            );
            const haystack = `${squad.gameName} ${squad.title} ${cleanDescription ?? ""} ${squad.rankRequirement ?? ""}`.toLowerCase();
            if (!haystack.includes(queryNeedle)) return false;
        }
        return true;
    });
}

export function countActiveSecondaryFilters(filters: {
    status: "" | SquadStatus;
    region: string;
    voiceChannel?: "" | SquadVoiceOption;
}): number {
    let count = 0;
    if (filters.status) count += 1;
    if (filters.region && filters.region !== "ALL") count += 1;
    if (filters.voiceChannel) count += 1;
    return count;
}
