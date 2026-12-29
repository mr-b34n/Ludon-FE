import React, { useId } from "react";
import { getLevelHudEffectSpec } from "../utils/levelHudEffects";

export interface AvatarLevelRingProps {
    rank: number;
    rankColor: string;
    progressPercent: number;
    isMaxRank: boolean;
    title: string;
    size?: "lg" | "sm" | "xs";
    containerClassName?: string;
    onClick?: () => void;
    children: React.ReactNode;
}

const CX = 60;
const CY = 60;
const ARC_RADIUS = 56.5;
const START_ANGLE = 122; // bottom-left (just past 7 o'clock)
const SWEEP_DEG = 296; // clockwise over 12 o'clock to 58° (leaves a 64° gap at 6 o'clock)

function polar(radius: number, deg: number): [number, number] {
    const rad = (deg * Math.PI) / 180;
    return [CX + radius * Math.cos(rad), CY + radius * Math.sin(rad)];
}

function describeArc(radius: number, startDeg: number, endDeg: number): string {
    const [sx, sy] = polar(radius, startDeg);
    const [ex, ey] = polar(radius, endDeg);
    const delta = (((endDeg - startDeg) % 360) + 360) % 360;
    const largeArc = delta > 180 ? 1 : 0;
    return `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

const HORSESHOE_ARC_PATH = describeArc(
    ARC_RADIUS,
    START_ANGLE,
    (START_ANGLE + SWEEP_DEG) % 360
);

function getActiveArcGlow(tier: number, primaryColor: string, isSmall: boolean): string | undefined {
    switch (tier) {
        case 2:
            return `drop-shadow(0 0 ${isSmall ? 2 : 3}px ${primaryColor}66)`;
        case 3:
            return `drop-shadow(0 0 ${isSmall ? 3 : 5}px ${primaryColor}80)`;
        case 4:
            return `drop-shadow(0 0 ${isSmall ? 4 : 6}px ${primaryColor}99)`;
        case 5:
            return `drop-shadow(0 0 ${isSmall ? 5 : 8}px ${primaryColor}B3)`;
        default:
            return undefined;
    }
}

function getBadgeShadow(tier: number, primaryColor: string): string {
    if (tier >= 5) {
        return "0 2px 6px rgba(0,0,0,0.65), 0 0 10px rgba(245,158,11,0.45)";
    }
    if (tier >= 3) {
        return `0 2px 6px rgba(0,0,0,0.65), 0 0 8px ${primaryColor}40`;
    }
    return "0 2px 6px rgba(0,0,0,0.65)";
}

/**
 * Minimal circular EXP progress ring + clean pill level badge seated in the 6 o'clock gap.
 * Keeps avatar photo interaction cleanly isolated inside the inner circle.
 */
export function AvatarLevelRing({
    rank,
    rankColor,
    progressPercent,
    isMaxRank,
    title,
    size = "lg",
    containerClassName,
    onClick,
    children,
}: AvatarLevelRingProps) {
    const uid = useId().replace(/:/g, "");
    const fillGradId = `alr-fill-${uid}`;
    const isSmall = size === "sm";
    const isXs = size === "xs";
    const isCompact = isSmall || isXs;

    const clampedPercent = Number.isFinite(progressPercent)
        ? Math.min(100, Math.max(0, progressPercent))
        : 0;
    const strokeDashoffset = 100 - clampedPercent;

    const hudEffect = getLevelHudEffectSpec(rank, rankColor);
    const { tier, highlightColor, primaryColor } = hudEffect;

    const tipAngle = START_ANGLE + (clampedPercent / 100) * SWEEP_DEG;
    const [sparkX, sparkY] = polar(ARC_RADIUS, tipAngle);

    const activeArcFilter = getActiveArcGlow(tier, primaryColor, isCompact);
    const badgeBorderColor =
        tier >= 5 ? "#FBBF24" : tier === 1 ? `${primaryColor}AA` : primaryColor;
    const badgeStyle: React.CSSProperties = {
        backgroundColor: tier >= 5 || isMaxRank ? "#141008" : "#0B101B",
        border: `${isCompact ? "1px" : "1.5px"} solid ${badgeBorderColor}`,
        boxShadow: getBadgeShadow(tier, primaryColor),
    };

    const badgeInner = (
        <>
            {hudEffect.hasPlateSheen && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 animate-hud-sheen"
                    style={{
                        background:
                            "linear-gradient(112deg, transparent 30%, rgba(255,255,255,0.22) 50%, transparent 70%)",
                    }}
                />
            )}
            <span
                className={
                    isXs
                        ? "relative z-10 text-[8px] font-extrabold tabular-nums leading-none"
                        : isSmall
                          ? "relative z-10 text-[9px] font-extrabold tabular-nums leading-none"
                          : "relative z-10 text-[11px] sm:text-xs font-extrabold tabular-nums leading-none"
                }
                style={{ color: isMaxRank ? "#FDE68A" : "#F8FAFC" }}
            >
                {rank}
            </span>
        </>
    );

    const badgeShapeClass = !isCompact && tier >= 4 ? "rounded-[6px]" : "rounded-full";
    const badgeLayoutClass = isXs
        ? "absolute -bottom-[5px] left-1/2 -translate-x-1/2 z-20 inline-flex items-center justify-center min-w-[15px] h-[12px] px-0.5 rounded-full overflow-hidden select-none"
        : isSmall
          ? "absolute -bottom-[6px] left-1/2 -translate-x-1/2 z-20 inline-flex items-center justify-center min-w-[18px] h-[14px] px-1 rounded-full overflow-hidden select-none"
          : `absolute -bottom-[10px] sm:-bottom-[11px] left-1/2 -translate-x-1/2 z-20 inline-flex items-center justify-center min-w-[26px] h-[20px] sm:min-w-[28px] sm:h-[22px] px-1.5 ${badgeShapeClass} overflow-hidden select-none`;

    const sizeContainerClass =
        containerClassName ??
        (isXs
            ? "w-7 h-7"
            : isSmall
              ? "w-10 h-10"
              : "w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28");

    return (
        <div
            data-hud-tier={hudEffect.tier}
            className={`relative ${sizeContainerClass} shrink-0`}
            title={title}
        >
            {/* Accessible progress semantics outside aria-hidden decorative SVG */}
            <div
                role="progressbar"
                aria-valuenow={clampedPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={title}
                className="sr-only"
            />

            {/* Subtle Tier 4–5 ambient radial aura */}
            {hudEffect.hasAvatarAuraPulse && (
                <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute ${isXs ? "-inset-1" : isSmall ? "-inset-1.5" : "-inset-2"} rounded-full animate-hud-aura`}
                    style={{
                        background: `radial-gradient(circle, ${primaryColor}30 0%, ${primaryColor}0D 55%, transparent 74%)`,
                    }}
                />
            )}

            {/* Inner circular avatar slot (interaction stays strictly inside the circle) */}
            <div
                className={
                    isCompact
                        ? "relative w-full h-full rounded-full overflow-hidden bg-surface flex items-center justify-center ring-1 ring-border/80 dark:ring-[#090D16] z-10 group/avatar"
                        : "relative w-full h-full rounded-full overflow-hidden bg-surface flex items-center justify-center ring-2 ring-[#090D16] z-10 group/avatar shadow-lg"
                }
            >
                {children}
            </div>

            {/* Tight circular EXP progress arc */}
            <svg
                viewBox="0 0 120 120"
                className={
                    isXs
                        ? "pointer-events-none absolute -inset-[3px] w-[calc(100%+6px)] h-[calc(100%+6px)] overflow-visible z-10"
                        : isSmall
                          ? "pointer-events-none absolute -inset-[4px] w-[calc(100%+8px)] h-[calc(100%+8px)] overflow-visible z-10"
                          : "pointer-events-none absolute -inset-[7px] sm:-inset-[8px] md:-inset-[9px] w-[calc(100%+14px)] h-[calc(100%+14px)] sm:w-[calc(100%+16px)] sm:h-[calc(100%+16px)] md:w-[calc(100%+18px)] md:h-[calc(100%+18px)] overflow-visible z-10"
                }
                aria-hidden="true"
            >
                <defs>
                    <linearGradient id={fillGradId} x1="0%" y1="100%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor={primaryColor} />
                        <stop offset="100%" stopColor={tier === 5 ? "#FFFBEB" : highlightColor} />
                    </linearGradient>
                </defs>

                {/* Subtle dark contrast backer */}
                <path
                    d={HORSESHOE_ARC_PATH}
                    fill="none"
                    stroke="rgba(5, 8, 15, 0.72)"
                    strokeWidth={isXs ? "10.5" : isSmall ? "9" : "6.2"}
                    strokeLinecap="round"
                />

                {/* Minimal empty track groove */}
                <path
                    d={HORSESHOE_ARC_PATH}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.14)"
                    strokeWidth={isXs ? "7" : isSmall ? "6" : "3.6"}
                    strokeLinecap="round"
                />

                {/* Tier 2–5 structural silhouette escalation (large profile ring) */}
                {!isCompact && tier >= 4 && (
                    <circle
                        cx={CX}
                        cy={CY}
                        r={59.5}
                        fill="none"
                        stroke={primaryColor}
                        strokeWidth="1"
                        strokeOpacity="0.35"
                        strokeDasharray="6 4"
                    />
                )}

                {!isCompact && tier >= 2 && (
                    <g fill={tier === 5 ? "#FFFBEB" : highlightColor}>
                        <polygon points="60,0 63.2,3.5 60,7 56.8,3.5" />
                        <rect x="0.8" y="59" width="3.2" height="2" rx="0.5" fill={primaryColor} />
                        <rect x="116" y="59" width="3.2" height="2" rx="0.5" fill={primaryColor} />
                    </g>
                )}

                {!isCompact && tier >= 3 && (
                    <g fill="none" stroke={highlightColor} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M 15 23 L 10 29 L 13 33" />
                        <path d="M 105 23 L 110 29 L 107 33" />
                    </g>
                )}

                {!isCompact && tier >= 4 && (
                    <g fill={primaryColor} fillOpacity="0.9">
                        <polygon points="2,46 6.5,51 5.5,55 1,50" />
                        <polygon points="118,46 113.5,51 114.5,55 119,50" />
                        <polygon points="2,74 6.5,69 5.5,65 1,70" />
                        <polygon points="118,74 113.5,69 114.5,65 119,70" />
                    </g>
                )}

                {!isCompact && tier >= 5 && (
                    <g>
                        <polygon points="50,3 54,5.5 52,9 48,6.5" fill={highlightColor} />
                        <polygon points="70,3 66,5.5 68,9 72,6.5" fill={highlightColor} />
                        <polygon points="60,-1.5 64,3 60,7.5 56,3" fill="#FFFBEB" stroke={primaryColor} strokeWidth="0.9" />
                    </g>
                )}

                {/* Active EXP fill arc */}
                {clampedPercent > 0 && (
                    <g style={activeArcFilter ? { filter: activeArcFilter } : undefined}>
                        <path
                            d={HORSESHOE_ARC_PATH}
                            pathLength={100}
                            fill="none"
                            stroke={tier === 1 ? primaryColor : `url(#${fillGradId})`}
                            strokeWidth={isXs ? "7.5" : isSmall ? "6.5" : "3.8"}
                            strokeLinecap="round"
                            strokeDasharray={100}
                            strokeDashoffset={strokeDashoffset}
                            className="transition-[stroke-dashoffset] duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                    </g>
                )}

                {/* Crisp leading tip dot for Tier 3+ while progressing */}
                {tier >= 3 && clampedPercent > 0 && clampedPercent < 100 && (
                    <circle
                        cx={sparkX.toFixed(2)}
                        cy={sparkY.toFixed(2)}
                        r={isXs ? "3.8" : isSmall ? "3.2" : "2.0"}
                        fill="#FFFFFF"
                        opacity="0.92"
                    />
                )}
            </svg>

            {/* Bottom-center minimal Level pill */}
            {onClick ? (
                <button
                    type="button"
                    onClick={onClick}
                    title={title}
                    aria-label={title}
                    style={badgeStyle}
                    className={`${badgeLayoutClass} cursor-pointer hover:brightness-115 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
                >
                    {badgeInner}
                </button>
            ) : (
                <div title={title} style={badgeStyle} className={badgeLayoutClass}>
                    {badgeInner}
                </div>
            )}
        </div>
    );
}
