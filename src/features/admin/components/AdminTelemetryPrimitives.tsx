import { useState } from "react";
import type {
    HttpTimelinePoint,
    ProductPulseDailyPoint,
} from "../api/adminMetrics.api";
import { cn } from "@/shared/utils/cn";

export type TelemetryTone = "neutral" | "accent" | "warning" | "danger";

export interface MiniSparklineProps {
    points: number[];
    tone?: TelemetryTone;
    ariaLabel: string;
    className?: string;
}

const SPARKLINE_STROKE: Record<TelemetryTone, string> = {
    neutral: "text-text-muted/75",
    accent: "text-primary",
    warning: "text-amber-600 dark:text-amber-400",
    danger: "text-rose-600 dark:text-rose-400",
};

/**
 * Compact inline SVG sparkline with soft area fill and a dot on the latest reading.
 * Returns null when fewer than 2 samples exist so initial loads never draw a fake flat line.
 */
export function MiniSparkline({
    points,
    tone = "neutral",
    ariaLabel,
    className,
}: MiniSparklineProps) {
    const cleanPoints = points.filter((p) => Number.isFinite(p));
    if (cleanPoints.length < 2) return null;

    const width = 180;
    const height = 24;
    const padX = 3;
    const padY = 4;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const min = Math.min(...cleanPoints);
    const max = Math.max(...cleanPoints);
    const span = max - min;
    const stepX = usableW / (cleanPoints.length - 1);

    const coords = cleanPoints.map((value, idx) => {
        const x = padX + idx * stepX;
        const normalized = span === 0 ? 0.5 : (value - min) / span;
        const y = padY + (1 - normalized) * usableH;
        return { x, y };
    });

    const polylinePoints = coords
        .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
        .join(" ");
    const first = coords[0];
    const last = coords[coords.length - 1];
    const areaPoints = `${first.x.toFixed(1)},${height} ${polylinePoints} ${last.x.toFixed(1)},${height}`;

    return (
        <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={ariaLabel}
            className={cn("w-full h-6 shrink-0 overflow-visible", SPARKLINE_STROKE[tone], className)}
        >
            <polygon
                points={areaPoints}
                fill="currentColor"
                fillOpacity={0.1}
            />
            <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={0.9}
                points={polylinePoints}
                vectorEffect="non-scaling-stroke"
            />
            <circle
                cx={last.x.toFixed(1)}
                cy={last.y.toFixed(1)}
                r="2.4"
                fill="currentColor"
            />
        </svg>
    );
}

export interface ThresholdMeterProps {
    value: number;
    max: number;
    warnPct?: number;
    dangerPct?: number;
    forceWarn?: boolean;
    ariaLabel: string;
    className?: string;
}

/**
 * Compact bullet-style threshold bar: calm primary below target,
 * warm amber at warnPct, rose at dangerPct, with a hairline tick at warnPct.
 */
export function ThresholdMeter({
    value,
    max,
    warnPct = 80,
    dangerPct = 92,
    forceWarn = false,
    ariaLabel,
    className,
}: ThresholdMeterProps) {
    const safeMax = Number.isFinite(max) && max > 0 ? max : 0;
    const safeValue = Number.isFinite(value) && value > 0 ? value : 0;
    const rawPct = safeMax > 0 ? Math.min(100, Math.max(0, (safeValue / safeMax) * 100)) : 0;
    const visualPct = safeValue > 0 ? Math.max(rawPct, 2) : 0;
    const clampedWarn = Math.min(100, Math.max(0, warnPct));

    const fillClass =
        rawPct >= dangerPct
            ? "bg-rose-500"
            : rawPct >= warnPct || forceWarn
            ? "bg-amber-500"
            : "bg-primary/80";

    return (
        <div
            role="progressbar"
            aria-label={ariaLabel}
            aria-valuemin={0}
            aria-valuemax={safeMax > 0 ? Math.round(safeMax) : 100}
            aria-valuenow={Math.round(safeValue)}
            className={cn(
                "relative h-1.5 w-full rounded-full bg-border/50 overflow-hidden",
                className
            )}
        >
            <div
                className={cn(
                    "h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none",
                    fillClass
                )}
                style={{ width: `${visualPct.toFixed(1)}%` }}
            />
            {clampedWarn > 0 && clampedWarn < 100 && (
                <span
                    aria-hidden="true"
                    className="absolute inset-y-0 w-px bg-text-faint/60"
                    style={{ left: `${clampedWarn}%` }}
                />
            )}
        </div>
    );
}

export interface ShareTrackProps {
    ratio: number;
    tone?: "neutral" | "warning" | "danger";
    className?: string;
}

/**
 * Slim 3px rounded bar placed flush beneath a table row label to compare magnitude on one scale.
 */
export function ShareTrack({ ratio, tone = "neutral", className }: ShareTrackProps) {
    const clamped = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
    const fillClass =
        tone === "danger"
            ? "bg-rose-500"
            : tone === "warning"
            ? "bg-amber-500"
            : "bg-primary/45";

    return (
        <div
            aria-hidden="true"
            className={cn(
                "h-[3px] w-full rounded-full bg-border/40 overflow-hidden",
                className
            )}
        >
            <div
                className={cn(
                    "h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none",
                    fillClass
                )}
                style={{ width: `${(clamped * 100).toFixed(1)}%` }}
            />
        </div>
    );
}

export type ActivityChartMode = "activity" | "posts" | "users";

export interface ActivityBarChartLabels {
    ariaLabel: string;
    postsUnit: string;
    commentsUnit: string;
    usersUnit: string;
    noActivityDay?: string;
    noPeriodActivity?: string;
}

export interface ActivityBarChartProps {
    data: ProductPulseDailyPoint[];
    mode: ActivityChartMode;
    labels: ActivityBarChartLabels;
    className?: string;
}

function formatShortDay(isoDate: string): string {
    const parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}`;
}

/**
 * Zero-dependency 7-day rounded bar chart with honest 0-baseline, faint gridlines,
 * and interactive hover/focus/tap column scrubbing.
 * Uses CSS grid columns so bars and date labels stay pixel-aligned at every viewport width.
 */
export function ActivityBarChart({
    data,
    mode,
    labels,
    className,
}: ActivityBarChartProps) {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    if (data.length === 0) return null;

    const values = data.map((d) => {
        if (mode === "users") return d.users;
        if (mode === "posts") return d.posts;
        return d.posts + d.comments;
    });

    const rawMax = Math.max(...values, 0);
    const scaleMax = rawMax > 0 ? rawMax : 1;

    const activeDay = activeIndex !== null ? data[activeIndex] ?? null : null;
    const activeDayIsEmpty =
        activeDay !== null &&
        activeDay.posts === 0 &&
        activeDay.comments === 0 &&
        activeDay.users === 0;
    const rangeLabel =
        data.length > 1
            ? `${formatShortDay(data[0].date)} – ${formatShortDay(data[data.length - 1].date)}`
            : formatShortDay(data[0].date);

    return (
        <div
            className={cn("space-y-1.5", className)}
            onMouseLeave={() => setActiveIndex(null)}
        >
            <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums min-h-[18px]">
                <span className="text-text-faint shrink-0">
                    {rawMax > 0 ? `max ${rawMax.toLocaleString("en-US")}` : "0"}
                </span>
                <span className="text-text-muted truncate text-right">
                    {activeDay ? (
                        activeDayIsEmpty ? (
                            <>
                                <strong className="font-medium text-text">
                                    {formatShortDay(activeDay.date)}
                                </strong>
                                {" · "}
                                <span className="text-text-faint">
                                    {labels.noActivityDay ?? "No activity"}
                                </span>
                            </>
                        ) : (
                            <>
                                <strong className="font-medium text-text">
                                    {formatShortDay(activeDay.date)}
                                </strong>
                                {" · "}
                                {activeDay.posts.toLocaleString("en-US")} {labels.postsUnit}
                                {" · "}
                                {activeDay.comments.toLocaleString("en-US")} {labels.commentsUnit}
                                {" · "}
                                {activeDay.users.toLocaleString("en-US")} {labels.usersUnit}
                            </>
                        )
                    ) : (
                        rangeLabel
                    )}
                </span>
            </div>

            <div
                role="img"
                aria-label={labels.ariaLabel}
                className="relative"
            >
                {/* Faint horizontal reference lines spanning the bar plot */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[96px] flex flex-col justify-between"
                >
                    <span className="w-full border-t border-text/[0.07]" />
                    <span className="w-full border-t border-text/[0.07]" />
                    <span className="w-full border-t border-text/[0.14]" />
                </div>

                {rawMax === 0 && (
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-[96px] flex items-center justify-center px-3"
                    >
                        <span className="px-2 py-0.5 rounded bg-surface/90 text-[11px] text-text-faint text-center">
                            {labels.noPeriodActivity ?? labels.noActivityDay ?? "No activity recorded in this period."}
                        </span>
                    </div>
                )}

                <div
                    className="relative grid gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
                >
                    {data.map((day, idx) => {
                        const value = values[idx];
                        const pct = value > 0 ? (value / scaleMax) * 100 : 0;
                        const isFocused = activeIndex === idx;
                        const isDimmed = activeIndex !== null && !isFocused;

                        const showPostsCap =
                            mode === "activity" && day.posts > 0 && value > 0;
                        const capPct = showPostsCap
                            ? Math.min(100, Math.max(4, (day.posts / value) * 100))
                            : 0;

                        return (
                            <button
                                key={day.date}
                                type="button"
                                aria-label={`${formatShortDay(day.date)}: ${day.posts} ${labels.postsUnit}, ${day.comments} ${labels.commentsUnit}, ${day.users} ${labels.usersUnit}`}
                                onMouseEnter={() => setActiveIndex(idx)}
                                onFocus={() => setActiveIndex(idx)}
                                onBlur={() => setActiveIndex(null)}
                                onClick={() =>
                                    setActiveIndex((prev) => (prev === idx ? null : idx))
                                }
                                className="group flex flex-col items-center gap-1.5 focus:outline-none cursor-pointer"
                            >
                                <span className="w-full h-[96px] pt-2 flex items-end justify-center">
                                    {value > 0 ? (
                                        <span
                                            className={cn(
                                                "relative w-full max-w-[30px] rounded-t-[4px] rounded-b-[1px] overflow-hidden bg-primary transition-opacity duration-150 motion-reduce:transition-none",
                                                isFocused
                                                    ? mode === "activity"
                                                        ? "opacity-65"
                                                        : "opacity-100"
                                                    : isDimmed
                                                    ? mode === "activity"
                                                        ? "opacity-20"
                                                        : "opacity-30"
                                                    : mode === "activity"
                                                    ? "opacity-45"
                                                    : "opacity-85"
                                            )}
                                            style={{
                                                height: `${Math.max(0, pct).toFixed(2)}%`,
                                                minHeight: "3px",
                                            }}
                                        >
                                            {showPostsCap && (
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute inset-x-0 top-0 bg-primary"
                                                    style={{
                                                        height: `${capPct.toFixed(2)}%`,
                                                        minHeight: "2px",
                                                    }}
                                                />
                                            )}
                                        </span>
                                    ) : (
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                "w-full max-w-[30px] h-[2px] rounded-full bg-text transition-opacity duration-150",
                                                isFocused ? "opacity-40" : "opacity-[0.22]"
                                            )}
                                        />
                                    )}
                                </span>

                                <span
                                    className={cn(
                                        "text-[11px] font-medium tabular-nums transition-colors whitespace-nowrap",
                                        isFocused
                                            ? "text-text"
                                            : value === 0
                                            ? "text-text-faint/65 group-hover:text-text-muted"
                                            : "text-text-faint group-hover:text-text-muted"
                                    )}
                                >
                                    {formatShortDay(day.date)}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

export interface HttpTrafficComboLabels {
    ariaLabel: string;
    windowLabel: string;
    reqPerMin: string;
    p95Label: string;
    noTimeline: string;
}

export interface HttpTrafficComboChartProps {
    timeline: HttpTimelinePoint[];
    slowThresholdMs: number;
    labels: HttpTrafficComboLabels;
    className?: string;
}

function formatMinuteClock(iso: string): string {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return iso;
    const h = String(parsed.getHours()).padStart(2, "0");
    const m = String(parsed.getMinutes()).padStart(2, "0");
    return `${h}:${m}`;
}

/**
 * Rolling 30-minute combo chart: muted request volume bars beneath a foreground
 * p95 latency polyline with optional slow-threshold guide and hover scrub readout.
 */
export function HttpTrafficComboChart({
    timeline,
    slowThresholdMs,
    labels,
    className,
}: HttpTrafficComboChartProps) {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    if (timeline.length === 0) return null;

    const totalWindowRequests = timeline.reduce((sum, pt) => sum + pt.requests, 0);
    if (totalWindowRequests === 0) {
        return (
            <div
                className={cn(
                    "flex items-center justify-between gap-2 text-xs text-text-faint",
                    className
                )}
            >
                <span>{labels.noTimeline}</span>
                <span className="tabular-nums shrink-0">{labels.windowLabel}</span>
            </div>
        );
    }

    const width = 600;
    const height = 104;
    const padTop = 8;
    const padBottom = 2;
    const plotH = height - padTop - padBottom;
    const colW = width / timeline.length;

    const maxReq = Math.max(...timeline.map((p) => p.requests), 1);
    const maxP95Raw = Math.max(...timeline.map((p) => p.p95LatencyMs), 0);
    const showThreshold =
        Number.isFinite(slowThresholdMs) &&
        slowThresholdMs > 0 &&
        maxP95Raw >= slowThresholdMs * 0.65;
    const maxP95 = showThreshold
        ? Math.max(maxP95Raw, slowThresholdMs * 1.1)
        : Math.max(maxP95Raw, 1);

    const coords = timeline.map((pt, idx) => {
        const x = idx * colW + colW / 2;
        const y = padTop + (1 - pt.p95LatencyMs / maxP95) * plotH;
        return { x, y, pt };
    });

    const polylinePoints = coords
        .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
        .join(" ");
    const firstCoord = coords[0];
    const lastCoord = coords[coords.length - 1];
    const areaPoints = `${firstCoord.x.toFixed(1)},${(padTop + plotH).toFixed(1)} ${polylinePoints} ${lastCoord.x.toFixed(1)},${(padTop + plotH).toFixed(1)}`;

    const thresholdY = showThreshold
        ? padTop + (1 - slowThresholdMs / maxP95) * plotH
        : null;

    const latestActiveIdx = timeline.reduce(
        (acc, pt, idx) => (pt.requests > 0 ? idx : acc),
        timeline.length - 1
    );
    const inspected =
        activeIndex !== null ? timeline[activeIndex] ?? null : timeline[latestActiveIdx];

    const tickIndices =
        timeline.length >= 4
            ? [
                  0,
                  Math.floor((timeline.length - 1) / 3),
                  Math.floor(((timeline.length - 1) * 2) / 3),
                  timeline.length - 1,
              ]
            : timeline.map((_, i) => i);

    return (
        <div
            className={cn("space-y-2", className)}
            onMouseLeave={() => setActiveIndex(null)}
        >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px] tabular-nums">
                <div className="flex items-center gap-3 flex-wrap text-text-faint">
                    <span className="font-medium text-text-muted">{labels.windowLabel}</span>
                    <span className="inline-flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className="inline-block w-2.5 h-2 rounded-[2px] bg-text-muted/30"
                        />
                        <span>{labels.reqPerMin}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span
                            aria-hidden="true"
                            className="inline-block w-3 h-[2px] rounded-full bg-primary"
                        />
                        <span>{labels.p95Label}</span>
                    </span>
                    <span className="text-text-faint/80">
                        max {maxP95Raw.toFixed(0)} ms
                    </span>
                    {showThreshold && (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                            <span
                                aria-hidden="true"
                                className="inline-block w-3 border-t border-dashed border-amber-500"
                            />
                            <span>{slowThresholdMs}ms</span>
                        </span>
                    )}
                </div>

                {inspected && (
                    <div className="text-text-muted truncate sm:text-right">
                        <strong className="font-medium text-text">
                            {formatMinuteClock(inspected.timestamp)}
                        </strong>
                        {" · "}
                        <span>{inspected.requests} req</span>
                        {" · "}
                        <span>p95 {inspected.p95LatencyMs.toFixed(1)} ms</span>
                        {inspected.errors5xx > 0 && (
                            <>
                                {" · "}
                                <span className="text-rose-600 dark:text-rose-400 font-medium">
                                    {inspected.errors5xx} 5xx
                                </span>
                            </>
                        )}
                    </div>
                )}
            </div>

            <div
                role="img"
                aria-label={labels.ariaLabel}
                className="relative w-full h-[104px]"
            >
                {/* Faint horizontal reference lines */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[8px] bottom-[2px] flex flex-col justify-between"
                >
                    <span className="w-full border-t border-text/[0.07]" />
                    <span className="w-full border-t border-text/[0.07]" />
                    <span className="w-full border-t border-text/[0.14]" />
                </div>

                {/* Optional dashed amber slow-request threshold guide */}
                {thresholdY !== null && (
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-500/65"
                        style={{ top: `${((thresholdY / height) * 100).toFixed(2)}%` }}
                    />
                )}

                {/* Request volume bars aligned 1:1 with percentage columns (no SVG corner stretching) */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-[8px] bottom-[2px] grid"
                    style={{ gridTemplateColumns: `repeat(${timeline.length}, minmax(0, 1fr))` }}
                >
                    {timeline.map((pt, idx) => {
                        if (pt.requests <= 0) {
                            return <span key={`bar-${pt.timestamp}`} />;
                        }
                        const barPct = (pt.requests / maxReq) * 85;
                        const isFocused = activeIndex === idx;
                        const has5xx = pt.errors5xx > 0;
                        return (
                            <span
                                key={`bar-${pt.timestamp}`}
                                className="flex items-end justify-center px-[1px]"
                            >
                                <span
                                    className={cn(
                                        "w-full max-w-[14px] rounded-t-[3px] transition-opacity duration-150 motion-reduce:transition-none",
                                        has5xx ? "bg-rose-500" : "bg-text-muted",
                                        has5xx
                                            ? isFocused
                                                ? "opacity-[0.62]"
                                                : "opacity-[0.42]"
                                            : isFocused
                                            ? "opacity-[0.34]"
                                            : "opacity-[0.18]"
                                    )}
                                    style={{
                                        height: `${barPct.toFixed(2)}%`,
                                        minHeight: "3px",
                                    }}
                                />
                            </span>
                        );
                    })}
                </div>

                {/* p95 latency polyline + soft fill stretched accurately to full container */}
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
                >
                    <polygon
                        points={areaPoints}
                        fill="currentColor"
                        fillOpacity={0.07}
                        className="text-primary"
                    />
                    <polyline
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylinePoints}
                        vectorEffect="non-scaling-stroke"
                        className="text-primary"
                    />
                </svg>

                {/* Crisp HTML crosshair + point dots so circles stay perfectly round */}
                {activeIndex !== null && coords[activeIndex] && (
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-[8px] bottom-[2px] w-px bg-text/20 -translate-x-1/2"
                        style={{
                            left: `${(((activeIndex + 0.5) / timeline.length) * 100).toFixed(3)}%`,
                        }}
                    />
                )}

                {coords.map((c, idx) => {
                    const isFocused = activeIndex === idx;
                    const showDot = isFocused || (activeIndex === null && c.pt.requests > 0);
                    if (!showDot) return null;
                    return (
                        <span
                            key={`dot-${c.pt.timestamp}`}
                            aria-hidden="true"
                            className={cn(
                                "pointer-events-none absolute rounded-full -translate-x-1/2 -translate-y-1/2",
                                isFocused ? "size-2 ring-2 ring-surface" : "size-[5px]",
                                c.pt.errors5xx > 0 ? "bg-rose-500" : "bg-primary"
                            )}
                            style={{
                                left: `${(((idx + 0.5) / timeline.length) * 100).toFixed(3)}%`,
                                top: `${((c.y / height) * 100).toFixed(2)}%`,
                            }}
                        />
                    );
                })}

                {/* Full-height column hit targets for hover / focus / tap scrub */}
                <div
                    className="relative z-10 grid h-full"
                    style={{ gridTemplateColumns: `repeat(${timeline.length}, minmax(0, 1fr))` }}
                >
                    {timeline.map((pt, idx) => (
                        <button
                            key={`hit-${pt.timestamp}`}
                            type="button"
                            aria-label={`${formatMinuteClock(pt.timestamp)}: ${pt.requests} req, p95 ${pt.p95LatencyMs.toFixed(1)} ms${pt.errors5xx > 0 ? `, ${pt.errors5xx} 5xx` : ""}`}
                            className="h-full w-full bg-transparent cursor-pointer focus:outline-none"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() =>
                                setActiveIndex((prev) => (prev === idx ? null : idx))
                            }
                            onFocus={() => setActiveIndex(idx)}
                            onBlur={() => setActiveIndex(null)}
                        />
                    ))}
                </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-text-faint tabular-nums">
                {tickIndices.map((idx) => (
                    <span key={timeline[idx].timestamp}>
                        {formatMinuteClock(timeline[idx].timestamp)}
                    </span>
                ))}
            </div>
        </div>
    );
}
