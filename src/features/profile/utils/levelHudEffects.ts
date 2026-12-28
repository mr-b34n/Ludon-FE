import { CREDIBILITY_RANKS } from "@/shared/constants/credibilityRanks";

export type LevelHudTier = 1 | 2 | 3 | 4 | 5;

export interface RankMetalPalette {
    highlightColor: string;
    primaryColor: string;
    deepColor: string;
}

export interface LevelHudEffectSpec {
    tier: LevelHudTier;
    tierLabel: "Recruit" | "Veteran" | "Expert" | "Elite" | "Master";
    highlightColor: string;
    primaryColor: string;
    deepColor: string;
    bezelGradient: string;
    crestDropShadow: string;
    barDropShadow: string;
    avatarBoxShadow: string;
    hasAvatarAuraPulse: boolean;
    plateBackground: string;
    plateBorderColor: string;
    plateBoxShadow: string;
    plateTextColor: string;
    levelLabelColor: string;
    hasPlateSheen: boolean;
    hasBarSheen: boolean;
    hasLeadingSpark: boolean;
    hasChassisRails: boolean;
    hasEndCapFin: boolean;
    barFillBackground: string;
    barFillGlow: string;
}

const RANK_METAL_PALETTES: Record<number, RankMetalPalette> = {
    1: { highlightColor: "#E2E8F0", primaryColor: "#94A3B8", deepColor: "#334155" }, // Forged Titanium
    2: { highlightColor: "#A7F3D0", primaryColor: "#34D399", deepColor: "#065F46" }, // Jade Alloy
    3: { highlightColor: "#6EE7B7", primaryColor: "#10B981", deepColor: "#064E3B" }, // Emerald Plasma
    4: { highlightColor: "#BAE6FD", primaryColor: "#38BDF8", deepColor: "#075985" }, // Cryo Steel
    5: { highlightColor: "#93C5FD", primaryColor: "#3B82F6", deepColor: "#1E3A8A" }, // Cobalt Core
    6: { highlightColor: "#C7D2FE", primaryColor: "#818CF8", deepColor: "#312E81" }, // Astral Indigo
    7: { highlightColor: "#E9D5FF", primaryColor: "#A855F7", deepColor: "#581C87" }, // Void Amethyst
    8: { highlightColor: "#FED7AA", primaryColor: "#F97316", deepColor: "#9A3412" }, // Solar Ember
    9: { highlightColor: "#FECACA", primaryColor: "#EF4444", deepColor: "#991B1B" }, // Crimson Apex
    10: { highlightColor: "#FEF9C3", primaryColor: "#F59E0B", deepColor: "#92400E" }, // Sovereign Gold
};

/**
 * Maps a DTT rank level (1..10) to forged-metal palettes and escalating HUD effects across 5 tiers.
 */
export function getLevelHudEffectSpec(
    rank: number,
    rankColor: string
): LevelHudEffectSpec {
    const safeRank = Number.isFinite(rank)
        ? Math.min(CREDIBILITY_RANKS.length, Math.max(1, Math.trunc(rank)))
        : 1;
    const palette = RANK_METAL_PALETTES[safeRank] ?? {
        highlightColor: "#E2E8F0",
        primaryColor: rankColor,
        deepColor: "#334155",
    };
    const { highlightColor, primaryColor, deepColor } = palette;

    if (safeRank >= 10) {
        return {
            tier: 5,
            tierLabel: "Master",
            highlightColor,
            primaryColor,
            deepColor,
            bezelGradient: `linear-gradient(135deg, ${highlightColor} 0%, ${primaryColor} 45%, ${deepColor} 100%)`,
            crestDropShadow: `drop-shadow(0 2px 4px rgba(0,0,0,0.88)) drop-shadow(0 0 10px ${primaryColor}99)`,
            barDropShadow: `drop-shadow(0 2px 4px rgba(0,0,0,0.88)) drop-shadow(0 0 9px ${primaryColor}66)`,
            avatarBoxShadow:
                "0 0 0 2px #FDE68A, 0 0 0 5px rgba(0,0,0,0.6), 0 0 24px rgba(245,158,11,0.55), 0 0 42px rgba(253,230,138,0.28), 0 14px 30px rgba(0,0,0,0.65)",
            hasAvatarAuraPulse: true,
            plateBackground: `linear-gradient(135deg, ${highlightColor}55 0%, ${primaryColor}44 42%, rgba(28,18,6,0.96) 100%)`,
            plateBorderColor: `${highlightColor}CC`,
            plateBoxShadow:
                "inset 0 1px 0 rgba(255,251,235,0.55), 0 0 12px rgba(245,158,11,0.45)",
            plateTextColor: "#FFFBEB",
            levelLabelColor: "#FDE68A",
            hasPlateSheen: true,
            hasBarSheen: true,
            hasLeadingSpark: true,
            hasChassisRails: true,
            hasEndCapFin: true,
            barFillBackground: `linear-gradient(90deg, ${deepColor} 0%, ${primaryColor} 48%, ${highlightColor} 88%, #FFFBEB 100%)`,
            barFillGlow: `inset 0 1px 0 rgba(255,251,235,0.6), 0 0 12px ${primaryColor}C0`,
        };
    }

    if (safeRank >= 7) {
        return {
            tier: 4,
            tierLabel: "Elite",
            highlightColor,
            primaryColor,
            deepColor,
            bezelGradient: `linear-gradient(135deg, ${highlightColor}E6 0%, ${primaryColor} 48%, ${deepColor} 100%)`,
            crestDropShadow: `drop-shadow(0 2px 4px rgba(0,0,0,0.88)) drop-shadow(0 0 8px ${primaryColor}80)`,
            barDropShadow: `drop-shadow(0 2px 4px rgba(0,0,0,0.88)) drop-shadow(0 0 8px ${primaryColor}55)`,
            avatarBoxShadow: `0 0 0 2px ${primaryColor}CC, 0 0 0 5px rgba(0,0,0,0.55), 0 0 20px ${primaryColor}66, 0 0 34px ${primaryColor}30, 0 14px 30px rgba(0,0,0,0.6)`,
            hasAvatarAuraPulse: true,
            plateBackground: `linear-gradient(135deg, ${primaryColor}52 0%, rgba(10,14,22,0.94) 72%)`,
            plateBorderColor: `${primaryColor}CC`,
            plateBoxShadow: `inset 0 1px 0 rgba(255,255,255,0.38), 0 0 12px ${primaryColor}55`,
            plateTextColor: "#FFFFFF",
            levelLabelColor: primaryColor,
            hasPlateSheen: true,
            hasBarSheen: true,
            hasLeadingSpark: true,
            hasChassisRails: true,
            hasEndCapFin: true,
            barFillBackground: `linear-gradient(90deg, ${deepColor} 0%, ${primaryColor} 58%, ${highlightColor} 100%)`,
            barFillGlow: `inset 0 1px 0 rgba(255,255,255,0.48), 0 0 11px ${primaryColor}AA`,
        };
    }

    if (safeRank >= 5) {
        return {
            tier: 3,
            tierLabel: "Expert",
            highlightColor,
            primaryColor,
            deepColor,
            bezelGradient: `linear-gradient(135deg, ${highlightColor}CC 0%, ${primaryColor}E0 52%, ${deepColor} 100%)`,
            crestDropShadow: `drop-shadow(0 2px 4px rgba(0,0,0,0.88)) drop-shadow(0 0 6px ${primaryColor}66)`,
            barDropShadow: `drop-shadow(0 2px 4px rgba(0,0,0,0.88)) drop-shadow(0 0 6px ${primaryColor}40)`,
            avatarBoxShadow: `0 0 0 2px ${primaryColor}B0, 0 0 0 5px rgba(0,0,0,0.55), 0 0 16px ${primaryColor}44, 0 14px 30px rgba(0,0,0,0.6)`,
            hasAvatarAuraPulse: false,
            plateBackground: `linear-gradient(135deg, ${primaryColor}48 0%, rgba(10,14,22,0.94) 75%)`,
            plateBorderColor: `${primaryColor}AA`,
            plateBoxShadow: `inset 0 1px 0 rgba(255,255,255,0.3), 0 0 8px ${primaryColor}38`,
            plateTextColor: "#FFFFFF",
            levelLabelColor: primaryColor,
            hasPlateSheen: true,
            hasBarSheen: true,
            hasLeadingSpark: true,
            hasChassisRails: true,
            hasEndCapFin: false,
            barFillBackground: `linear-gradient(90deg, ${deepColor} 0%, ${primaryColor} 64%, ${highlightColor} 100%)`,
            barFillGlow: `inset 0 1px 0 rgba(255,255,255,0.4), 0 0 10px ${primaryColor}8C`,
        };
    }

    if (safeRank >= 3) {
        return {
            tier: 2,
            tierLabel: "Veteran",
            highlightColor,
            primaryColor,
            deepColor,
            bezelGradient: `linear-gradient(135deg, ${highlightColor}B3 0%, ${primaryColor}CC 52%, ${deepColor} 100%)`,
            crestDropShadow: `drop-shadow(0 2px 4px rgba(0,0,0,0.88)) drop-shadow(0 0 4px ${primaryColor}50)`,
            barDropShadow: "drop-shadow(0 2px 4px rgba(0,0,0,0.88))",
            avatarBoxShadow: `0 0 0 2px ${primaryColor}99, 0 0 0 5px rgba(0,0,0,0.55), 0 0 12px ${primaryColor}2E, 0 14px 30px rgba(0,0,0,0.6)`,
            hasAvatarAuraPulse: false,
            plateBackground: `linear-gradient(135deg, ${primaryColor}40 0%, rgba(10,14,22,0.94) 75%)`,
            plateBorderColor: `${primaryColor}99`,
            plateBoxShadow: `inset 0 1px 0 rgba(255,255,255,0.24), 0 0 6px ${primaryColor}26`,
            plateTextColor: "#FFFFFF",
            levelLabelColor: primaryColor,
            hasPlateSheen: false,
            hasBarSheen: false,
            hasLeadingSpark: true,
            hasChassisRails: false,
            hasEndCapFin: false,
            barFillBackground: `linear-gradient(90deg, ${deepColor} 0%, ${primaryColor} 72%, ${highlightColor} 100%)`,
            barFillGlow: `inset 0 1px 0 rgba(255,255,255,0.35), 0 0 9px ${primaryColor}80`,
        };
    }

    return {
        tier: 1,
        tierLabel: "Recruit",
        highlightColor,
        primaryColor,
        deepColor,
        bezelGradient: `linear-gradient(135deg, ${highlightColor}A6 0%, ${primaryColor}BF 52%, ${deepColor} 100%)`,
        crestDropShadow: "drop-shadow(0 2px 4px rgba(0,0,0,0.88))",
        barDropShadow: "drop-shadow(0 2px 4px rgba(0,0,0,0.88))",
        avatarBoxShadow: `0 0 0 2px ${primaryColor}88, 0 0 0 5px rgba(0,0,0,0.55), 0 14px 30px rgba(0,0,0,0.6)`,
        hasAvatarAuraPulse: false,
        plateBackground: `linear-gradient(135deg, ${primaryColor}38 0%, rgba(10,14,22,0.94) 75%)`,
        plateBorderColor: `${primaryColor}88`,
        plateBoxShadow: "inset 0 1px 0 rgba(255,255,255,0.22)",
        plateTextColor: "#FFFFFF",
        levelLabelColor: primaryColor,
        hasPlateSheen: false,
        hasBarSheen: false,
        hasLeadingSpark: false,
        hasChassisRails: false,
        hasEndCapFin: false,
        barFillBackground: `linear-gradient(90deg, ${deepColor} 0%, ${primaryColor} 75%, ${highlightColor} 100%)`,
        barFillGlow: `inset 0 1px 0 rgba(255,255,255,0.28), 0 0 8px ${primaryColor}66`,
    };
}
