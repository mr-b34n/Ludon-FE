import type { PassportStatsDto } from "@/shared/api/types";

export interface PassportCardGameLine {
    name: string;
    playtimeHours: number;
    achievements?: number | null;
    totalAchievements?: number | null;
}

export interface PassportCardRenderData {
    name: string;
    username: string;
    avatarUrl?: string;
    linked: boolean;
    isPrivateOrEmpty?: boolean;
    stats: PassportStatsDto | null;
    topGames: PassportCardGameLine[];
    profileUrl: string;
    labels?: {
        verifiedSteam?: string;
        hours?: string;
        games?: string;
        achievements?: string;
        topGames?: string;
        privateSteam?: string;
        unlinkedSubtitle?: string;
    };
}

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 630;
const AVATAR_LOAD_TIMEOUT_MS = 4000;
const FONT_FAMILY = "'Inter', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif";

export function buildProfileShareUrl(
    username?: string | null,
    userId?: string | null,
    origin?: string
): string {
    const rawOrigin =
        origin?.trim() ||
        (typeof window !== "undefined" ? window.location.origin : "https://ludon.games");
    const base = rawOrigin.replace(/\/+$/, "");
    const cleanUsername = (username ?? "").trim().replace(/^@+/, "");

    if (cleanUsername) {
        return `${base}/profile/@${cleanUsername}`;
    }

    const cleanUserId = (userId ?? "").trim();
    if (cleanUserId) {
        return `${base}/profile/${cleanUserId}`;
    }

    return `${base}/profile/me`;
}

export function extractInitials(
    name?: string | null,
    username?: string | null
): string {
    const trimmedName = (name ?? "").trim();
    const source = trimmedName || (username ?? "").trim().replace(/^@+/, "");
    const words = source.split(/\s+/).filter(Boolean);

    if (words.length >= 2) {
        const first = Array.from(words[0])[0] ?? "";
        const last = Array.from(words[words.length - 1])[0] ?? "";
        return `${first}${last}`.toUpperCase();
    }
    if (words.length === 1) {
        return Array.from(words[0]).slice(0, 2).join("").toUpperCase();
    }
    return "LG";
}

export function formatCompactHours(hours: number): string {
    const safeHours = Number.isFinite(hours) && hours > 0 ? hours : 0;
    return `${Math.round(safeHours).toLocaleString("en-US")}h`;
}

function isLoadableImageUrl(url?: string): url is string {
    if (!url) return false;
    try {
        const base = typeof window !== "undefined" ? window.location.origin : "https://ludon.games";
        const parsed = new URL(url, base);
        return (
            parsed.protocol === "https:" ||
            parsed.protocol === "http:" ||
            parsed.protocol === "data:" ||
            parsed.protocol === "blob:"
        );
    } catch {
        return false;
    }
}

function loadAvatarImage(url?: string): Promise<HTMLImageElement | null> {
    if (!isLoadableImageUrl(url) || typeof Image === "undefined") {
        return Promise.resolve(null);
    }

    return new Promise((resolve) => {
        const img = new Image();
        let settled = false;

        const finish = (result: HTMLImageElement | null) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            img.onload = null;
            img.onerror = null;
            resolve(result);
        };

        const timer = window.setTimeout(() => finish(null), AVATAR_LOAD_TIMEOUT_MS);

        img.crossOrigin = "anonymous";
        img.onload = () => {
            if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                finish(img);
            } else {
                finish(null);
            }
        };
        img.onerror = () => finish(null);
        img.src = url;
    });
}

function traceRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (maxWidth <= 0) return "";
    if (ctx.measureText(text).width <= maxWidth) return text;

    const ellipsis = "…";
    const ellipsisWidth = ctx.measureText(ellipsis).width;
    if (ellipsisWidth >= maxWidth) return "";

    let low = 0;
    let high = text.length;
    while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        const candidate = text.slice(0, mid);
        if (ctx.measureText(candidate).width + ellipsisWidth <= maxWidth) {
            low = mid;
        } else {
            high = mid - 1;
        }
    }

    return `${text.slice(0, low).trimEnd()}${ellipsis}`;
}

function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines: number
): string[] {
    const words = text.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];

    const lines: string[] = [];
    let current = words[0];

    for (let i = 1; i < words.length; i += 1) {
        const next = `${current} ${words[i]}`;
        if (ctx.measureText(next).width <= maxWidth) {
            current = next;
        } else {
            lines.push(current);
            if (lines.length === maxLines - 1) {
                const remaining = words.slice(i).join(" ");
                lines.push(truncateText(ctx, remaining, maxWidth));
                return lines;
            }
            current = words[i];
        }
    }

    lines.push(truncateText(ctx, current, maxWidth));
    return lines;
}

function drawAvatar(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    avatarImg: HTMLImageElement | null,
    data: PassportCardRenderData
) {
    // Outer ring glow
    const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    ringGrad.addColorStop(0, data.linked ? "#10B981" : "#1688E8");
    ringGrad.addColorStop(1, "#06B6D4");

    ctx.beginPath();
    ctx.arc(cx, cy, radius + 3.5, 0, Math.PI * 2);
    ctx.fillStyle = ringGrad;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    if (avatarImg) {
        const imgAspect = avatarImg.naturalWidth / avatarImg.naturalHeight;
        const boxSize = radius * 2;
        let drawW = boxSize;
        let drawH = boxSize;
        if (imgAspect > 1) {
            drawW = boxSize * imgAspect;
        } else if (imgAspect < 1) {
            drawH = boxSize / imgAspect;
        }
        ctx.drawImage(avatarImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    } else {
        const bgGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        bgGrad.addColorStop(0, "#12324D");
        bgGrad.addColorStop(1, "#0D2D2B");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

        const initials = extractInitials(data.name, data.username);
        ctx.font = `800 38px ${FONT_FAMILY}`;
        ctx.fillStyle = "#F8FAFC";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(initials, cx, cy + 2);
    }

    ctx.restore();
}

function drawVerifiedPill(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string
) {
    ctx.font = `700 13px ${FONT_FAMILY}`;
    const textW = ctx.measureText(label).width;
    const pillH = 28;
    const pillW = Math.ceil(textW + 34);

    traceRoundedRect(ctx, x, y, pillW, pillH, 999);
    ctx.fillStyle = "rgba(16, 185, 129, 0.16)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(16, 185, 129, 0.45)";
    ctx.stroke();

    // Small emerald check indicator
    ctx.beginPath();
    ctx.arc(x + 14, y + pillH / 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#34D399";
    ctx.fill();

    ctx.fillStyle = "#6EE7B7";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + 24, y + pillH / 2 + 0.5);
}

function drawKpiCard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    value: string,
    accentColor: string,
    badgeText?: string
) {
    traceRoundedRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.stroke();

    // Top subtle accent bar
    traceRoundedRect(ctx, x + 22, y + 18, 28, 3, 2);
    ctx.fillStyle = accentColor;
    ctx.fill();

    ctx.font = `600 14px ${FONT_FAMILY}`;
    ctx.fillStyle = "#94A3B8";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(truncateText(ctx, label, w - 44), x + 22, y + 32);

    ctx.font = `800 42px ${FONT_FAMILY}`;
    ctx.fillStyle = "#F8FAFC";
    ctx.textBaseline = "bottom";
    const valueText = truncateText(ctx, value, badgeText ? w - 122 : w - 44);
    ctx.fillText(valueText, x + 22, y + h - 20);

    if (badgeText) {
        ctx.font = `700 13px ${FONT_FAMILY}`;
        const bw = Math.ceil(ctx.measureText(badgeText).width + 18);
        const bh = 26;
        const bx = x + w - 22 - bw;
        const by = y + h - 24 - bh;
        traceRoundedRect(ctx, bx, by, bw, bh, 999);
        ctx.fillStyle = "rgba(251, 191, 36, 0.15)";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
        ctx.stroke();

        ctx.fillStyle = "#FCD34D";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(badgeText, bx + bw / 2, by + bh / 2 + 0.5);
    }
}

function drawLockIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    ctx.save();
    ctx.strokeStyle = "#94A3B8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 5, 8, Math.PI, 0, false);
    ctx.stroke();

    traceRoundedRect(ctx, cx - 12, cy - 3, 24, 18, 4);
    ctx.fillStyle = "rgba(148, 163, 184, 0.16)";
    ctx.fill();
    ctx.stroke();
    ctx.restore();
}

function drawPassportCard(
    canvas: HTMLCanvasElement,
    data: PassportCardRenderData,
    avatarImg: HTMLImageElement | null
) {
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
        throw new Error("Could not acquire 2D canvas context");
    }

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
    bgGrad.addColorStop(0, "#090E17");
    bgGrad.addColorStop(0.5, "#0D1523");
    bgGrad.addColorStop(1, "#091019");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    // Subtle emerald/cyan ambient glows
    const emeraldGlow = ctx.createRadialGradient(180, 110, 20, 180, 110, 460);
    emeraldGlow.addColorStop(0, "rgba(16, 185, 129, 0.16)");
    emeraldGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = emeraldGlow;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    const cyanGlow = ctx.createRadialGradient(1040, 120, 10, 1040, 120, 480);
    cyanGlow.addColorStop(0, "rgba(22, 136, 232, 0.2)");
    cyanGlow.addColorStop(1, "rgba(22, 136, 232, 0)");
    ctx.fillStyle = cyanGlow;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    const bottomGlow = ctx.createRadialGradient(940, 560, 20, 940, 560, 420);
    bottomGlow.addColorStop(0, "rgba(6, 182, 212, 0.11)");
    bottomGlow.addColorStop(1, "rgba(6, 182, 212, 0)");
    ctx.fillStyle = bottomGlow;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    // Rounded frame
    traceRoundedRect(ctx, 24, 24, CARD_WIDTH - 48, CARD_HEIGHT - 48, 28);
    ctx.fillStyle = "rgba(11, 18, 30, 0.42)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.stroke();

    // Top accent strip
    ctx.save();
    traceRoundedRect(ctx, 24, 24, CARD_WIDTH - 48, CARD_HEIGHT - 48, 28);
    ctx.clip();
    const topBarGrad = ctx.createLinearGradient(24, 0, CARD_WIDTH - 24, 0);
    topBarGrad.addColorStop(0, "#1688E8");
    topBarGrad.addColorStop(0.55, "#06B6D4");
    topBarGrad.addColorStop(1, "#10B981");
    ctx.fillStyle = topBarGrad;
    ctx.fillRect(24, 24, CARD_WIDTH - 48, 4);
    ctx.restore();

    // Wordmark top-right
    ctx.font = `900 22px ${FONT_FAMILY}`;
    ctx.fillStyle = "#F8FAFC";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText("LUDON", 1128, 92);

    const wordmarkW = ctx.measureText("LUDON").width;
    ctx.beginPath();
    ctx.arc(1128 - wordmarkW - 14, 92, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#10B981";
    ctx.fill();

    // Header: avatar + identity
    drawAvatar(ctx, 128, 130, 54, avatarImg, data);

    const cleanUsername = data.username.trim().replace(/^@+/, "");
    const displayName = data.name.trim() || (cleanUsername ? `@${cleanUsername}` : "Gamer");

    ctx.font = `800 42px ${FONT_FAMILY}`;
    ctx.fillStyle = "#F8FAFC";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText(truncateText(ctx, displayName, 740), 212, 122);

    let pillX = 212;
    if (cleanUsername) {
        ctx.font = `500 21px ${FONT_FAMILY}`;
        ctx.fillStyle = "#94A3B8";
        const handleText = truncateText(ctx, `@${cleanUsername}`, 460);
        ctx.fillText(handleText, 212, 158);
        pillX = 212 + Math.ceil(ctx.measureText(handleText).width) + 16;
    }

    if (data.linked) {
        drawVerifiedPill(
            ctx,
            pillX,
            136,
            data.labels?.verifiedSteam ?? "Verified Steam"
        );
    }

    // Body
    if (data.linked && data.stats) {
        const { stats } = data;
        const cardGap = 20;
        const cardW = (1056 - cardGap * 2) / 3;
        const cardY = 222;
        const cardH = 126;

        const safeGames = Number.isFinite(stats.totalGames) && stats.totalGames > 0
            ? Math.round(stats.totalGames)
            : 0;
        const hasTracked = Number.isFinite(stats.totalAchievementsTracked) && stats.totalAchievementsTracked > 0;
        const safeUnlocked = Number.isFinite(stats.totalAchievementsUnlocked) && stats.totalAchievementsUnlocked > 0
            ? Math.round(stats.totalAchievementsUnlocked)
            : 0;

        let completionBadge: string | undefined;
        if (hasTracked) {
            const rawPct =
                typeof stats.achievementCompletionPct === "number" &&
                Number.isFinite(stats.achievementCompletionPct)
                    ? stats.achievementCompletionPct
                    : (safeUnlocked / stats.totalAchievementsTracked) * 100;
            const clampedPct = Math.min(100, Math.max(0, Math.round(rawPct)));
            completionBadge = `${clampedPct}%`;
        }

        drawKpiCard(
            ctx,
            72,
            cardY,
            cardW,
            cardH,
            data.labels?.hours ?? "Total Hours",
            formatCompactHours(stats.totalHours),
            "#1688E8"
        );
        drawKpiCard(
            ctx,
            72 + cardW + cardGap,
            cardY,
            cardW,
            cardH,
            data.labels?.games ?? "Owned Games",
            safeGames.toLocaleString("en-US"),
            "#10B981"
        );
        drawKpiCard(
            ctx,
            72 + (cardW + cardGap) * 2,
            cardY,
            cardW,
            cardH,
            data.labels?.achievements ?? "Steam Achievements",
            hasTracked ? safeUnlocked.toLocaleString("en-US") : "—",
            "#F59E0B",
            completionBadge
        );

        const visibleTopGames = data.topGames.slice(0, 3);
        if (visibleTopGames.length > 0) {
            ctx.font = `700 13px ${FONT_FAMILY}`;
            ctx.fillStyle = "#64748B";
            ctx.textAlign = "left";
            ctx.textBaseline = "alphabetic";
            ctx.fillText((data.labels?.topGames ?? "Top Games").toUpperCase(), 72, 382);

            visibleTopGames.forEach((game, idx) => {
                const rowY = 396 + idx * 52;
                const rowH = 42;

                traceRoundedRect(ctx, 72, rowY, 1056, rowH, 12);
                ctx.fillStyle = "rgba(15, 23, 42, 0.62)";
                ctx.fill();
                ctx.lineWidth = 1;
                ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
                ctx.stroke();

                // Rank number
                ctx.font = `700 13px ${FONT_FAMILY}`;
                ctx.fillStyle = "#64748B";
                ctx.textAlign = "left";
                ctx.textBaseline = "middle";
                ctx.fillText(`0${idx + 1}`, 92, rowY + rowH / 2 + 0.5);

                // Right-side hours + optional pure Steam achievement pill
                const hoursLabel = formatCompactHours(game.playtimeHours);
                ctx.font = `700 14px ${FONT_FAMILY}`;
                const hoursW = Math.ceil(ctx.measureText(hoursLabel).width);
                const rightPadX = 1108;

                ctx.fillStyle = "#CBD5E1";
                ctx.textAlign = "right";
                ctx.fillText(hoursLabel, rightPadX, rowY + rowH / 2 + 0.5);

                let nameMaxX = rightPadX - hoursW - 24;

                if (
                    typeof game.totalAchievements === "number" &&
                    game.totalAchievements > 0 &&
                    typeof game.achievements === "number"
                ) {
                    const achText = `${game.achievements}/${game.totalAchievements}`;
                    ctx.font = `700 12px ${FONT_FAMILY}`;
                    const pillW = Math.ceil(ctx.measureText(achText).width + 20);
                    const pillH = 24;
                    const pillXRight = rightPadX - hoursW - 14;
                    const pillLeft = pillXRight - pillW;
                    const pillTop = rowY + (rowH - pillH) / 2;

                    traceRoundedRect(ctx, pillLeft, pillTop, pillW, pillH, 999);
                    ctx.fillStyle = "rgba(251, 191, 36, 0.14)";
                    ctx.fill();
                    ctx.lineWidth = 1;
                    ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
                    ctx.stroke();

                    ctx.fillStyle = "#FCD34D";
                    ctx.textAlign = "center";
                    ctx.fillText(achText, pillLeft + pillW / 2, rowY + rowH / 2 + 0.5);

                    nameMaxX = pillLeft - 20;
                }

                // Game title
                ctx.font = `600 16px ${FONT_FAMILY}`;
                ctx.fillStyle = "#F1F5F9";
                ctx.textAlign = "left";
                const titleStartX = 126;
                ctx.fillText(
                    truncateText(ctx, game.name, nameMaxX - titleStartX),
                    titleStartX,
                    rowY + rowH / 2 + 0.5
                );
            });
        }
    } else if (data.linked && data.isPrivateOrEmpty) {
        traceRoundedRect(ctx, 72, 248, 1056, 224, 22);
        ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
        ctx.stroke();

        drawLockIcon(ctx, 600, 326);

        ctx.font = `600 22px ${FONT_FAMILY}`;
        ctx.fillStyle = "#CBD5E1";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const message =
            data.labels?.privateSteam ??
            "This Steam library is private, empty, or temporarily unavailable.";
        const lines = wrapText(ctx, message, 760, 2);
        const startY = lines.length === 1 ? 392 : 378;
        lines.forEach((line, i) => {
            ctx.fillText(line, 600, startY + i * 32);
        });
    } else {
        traceRoundedRect(ctx, 72, 248, 1056, 224, 22);
        ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(22, 136, 232, 0.28)";
        ctx.stroke();

        const accentLine = ctx.createLinearGradient(520, 0, 680, 0);
        accentLine.addColorStop(0, "#1688E8");
        accentLine.addColorStop(1, "#10B981");
        traceRoundedRect(ctx, 560, 314, 80, 4, 2);
        ctx.fillStyle = accentLine;
        ctx.fill();

        ctx.font = `600 26px ${FONT_FAMILY}`;
        ctx.fillStyle = "#E2E8F0";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const subtitle =
            data.labels?.unlinkedSubtitle ??
            "View this gamer profile, posts, and library on Ludon.";
        const lines = wrapText(ctx, subtitle, 820, 2);
        const startY = lines.length === 1 ? 368 : 356;
        lines.forEach((line, i) => {
            ctx.fillText(line, 600, startY + i * 36);
        });
    }

    // Footer divider
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(72, 556);
    ctx.lineTo(1128, 556);
    ctx.stroke();

    const displayUrl = data.profileUrl.replace(/^https?:\/\//, "");
    ctx.font = `500 16px ${FONT_FAMILY}`;
    ctx.fillStyle = "#38BDF8";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(truncateText(ctx, displayUrl, 820), 72, 582);

    ctx.font = `700 12px ${FONT_FAMILY}`;
    ctx.fillStyle = "#64748B";
    ctx.textAlign = "right";
    ctx.fillText("GAMER PASSPORT", 1128, 582);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        try {
            canvas.toBlob((blob) => {
                if (blob) {
                    resolve(blob);
                } else {
                    reject(new Error("Canvas PNG export returned empty blob"));
                }
            }, "image/png");
        } catch (err) {
            reject(err);
        }
    });
}

export async function renderGamerPassportCanvas(
    data: PassportCardRenderData
): Promise<Blob> {
    const avatarImg = await loadAvatarImage(data.avatarUrl);

    try {
        const canvas = document.createElement("canvas");
        drawPassportCard(canvas, data, avatarImg);
        return await canvasToPngBlob(canvas);
    } catch {
        if (!avatarImg) {
            throw new Error("Failed to export gamer passport card");
        }
        // Retry on a fresh untainted canvas using the initials avatar fallback
        const fallbackCanvas = document.createElement("canvas");
        drawPassportCard(fallbackCanvas, data, null);
        return canvasToPngBlob(fallbackCanvas);
    }
}
