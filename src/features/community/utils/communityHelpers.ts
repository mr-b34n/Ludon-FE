import { useCallback, useEffect, useRef, useState } from "react";
import { translate } from "@/shared/hooks/useTranslate";

export interface ParsedRuleItem {
    id: string;
    title: string;
    description: string;
}

/**
 * Formats community tags: splits comma-separated items, strips leading '#', removes generic 'indie',
 * and falls back to non-indie category when empty.
 */
export function formatCommunityTags(tags?: string[], category?: string): string[] {
    const rawTags: string[] = [];
    if (Array.isArray(tags)) {
        tags.forEach((tag) => {
            if (typeof tag === "string") {
                tag.split(",").forEach((sub) => {
                    const trimmed = sub.trim();
                    if (trimmed) rawTags.push(trimmed);
                });
            }
        });
    }

    const clean = rawTags
        .map((tag) => tag.replace(/^#+/, "").trim())
        .filter((tag) => Boolean(tag) && tag.toLowerCase() !== "indie");

    if (clean.length === 0 && category && category.toLowerCase() !== "indie") {
        clean.push(category.toLowerCase().replace(/\s+/g, ""));
    }

    return clean;
}

/**
 * Checks if a community matches the current joined list by `joined` flag, id, or slug.
 */
export function isCommunityJoinedMatch(
    community: { id: string | number; slug?: string; joined?: boolean },
    joinedCommunityIds: string[]
): boolean {
    if (community.joined) return true;
    const idLower = String(community.id).toLowerCase();
    const slugLower = community.slug ? String(community.slug).toLowerCase() : "";
    return joinedCommunityIds.some((jid) => {
        const jidLower = String(jid).toLowerCase();
        return jidLower === idLower || (Boolean(slugLower) && jidLower === slugLower);
    });
}

function stripLeadingRuleNumber(text: string): string {
    const trimmed = text.trim();
    const stripped = trimmed.replace(/^\s*(?:rule\s*)?\d{1,2}\s*[.):\-–]\s*/i, "").trim();
    return stripped || trimmed;
}

/**
 * Parses community rules from a JSON string, plain multiline text, or array into normalized items.
 */
export function parseCommunityRules(rawRules?: unknown): ParsedRuleItem[] | null {
    if (!rawRules) return null;

    let parsed: unknown = rawRules;
    if (typeof rawRules === "string") {
        const trimmed = rawRules.trim();
        if (!trimmed) return null;
        try {
            parsed = JSON.parse(trimmed);
        } catch {
            const lines = trimmed
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean);
            if (lines.length === 0) return null;
            return lines.map((line, idx) => ({
                id: `rule-${idx + 1}`,
                title: stripLeadingRuleNumber(line),
                description: "",
            }));
        }
    }

    if (!Array.isArray(parsed) || parsed.length === 0) return null;

    const normalized: ParsedRuleItem[] = [];
    parsed.forEach((item, idx) => {
        if (typeof item === "string") {
            const text = item.trim();
            if (text) {
                normalized.push({ id: `rule-${idx + 1}`, title: stripLeadingRuleNumber(text), description: "" });
            }
            return;
        }
        if (item && typeof item === "object") {
            const rec = item as Record<string, unknown>;
            const rawTitle = String(
                rec.title || rec.titleVi || rec.titleEn || rec.text || translate("hub.ruleNumber", { num: idx + 1 })
            ).trim();
            const title = stripLeadingRuleNumber(rawTitle);
            const description = String(
                rec.description || rec.desc || rec.descVi || rec.descEn || (rec.title ? rec.text || "" : "")
            ).trim();
            if (title || description) {
                normalized.push({
                    id: String(rec.id || `rule-${idx + 1}`),
                    title,
                    description,
                });
            }
        }
    });

    return normalized.length > 0 ? normalized : null;
}

/**
 * Extracts a two-line calendar badge (month/day) from common event date strings.
 */
export function parseEventDateBadge(dateStr?: string): { top: string; bottom: string } {
    const trimmed = (dateStr || "").trim();
    if (!trimmed) return { top: "—", bottom: "—" };

    // ISO date: YYYY-MM-DD
    const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
    if (isoMatch) {
        return {
            top: isoMatch[2].padStart(2, "0"),
            bottom: isoMatch[3].padStart(2, "0"),
        };
    }

    // Slash date: DD/MM/YYYY or MM/DD/YYYY
    const slashMatch = /^(\d{1,2})\/(\d{1,2})\/\d{2,4}$/.exec(trimmed);
    if (slashMatch) {
        const first = Number(slashMatch[1]);
        const second = Number(slashMatch[2]);
        if (second > 12 && first <= 12) {
            return {
                top: String(first).padStart(2, "0"),
                bottom: String(second).padStart(2, "0"),
            };
        }
        return {
            top: String(second).padStart(2, "0"),
            bottom: String(first).padStart(2, "0"),
        };
    }

    const parts = trimmed.split(/\s+/);
    if (parts.length >= 2) {
        return { top: parts[0], bottom: parts[1] };
    }

    return { top: trimmed, bottom: "—" };
}

/**
 * Auto-dismissing toast state that clears any previous timer before starting a new one.
 */
export function useTimedToast(durationMs = 3500) {
    const [message, setMessage] = useState<string | null>(null);
    const [isError, setIsError] = useState(false);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearToast = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        setMessage(null);
    }, []);

    const showToast = useCallback(
        (msg: string, error = false) => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
            setIsError(error);
            setMessage(msg);
            timerRef.current = setTimeout(() => {
                setMessage(null);
                timerRef.current = null;
            }, durationMs);
        },
        [durationMs]
    );

    useEffect(() => {
        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
        };
    }, []);

    return { message, isError, showToast, clearToast };
}

/**
 * Only platform admins or moderators may create new communities.
 */
export function canCreatePlatformCommunity(
    user?: { role?: string | null } | null
): boolean {
    if (!user?.role) return false;
    const role = String(user.role).toLowerCase();
    return role === "admin" || role === "moderator";
}

/**
 * Normalizes community privacy to a restricted badge kind, or null for public communities.
 */
export function getRestrictedPrivacyType(
    privacy?: string | null
): "private" | "invite_only" | null {
    const normalized = String(privacy || "").toLowerCase().trim();
    if (normalized === "private") return "private";
    if (normalized === "invite_only" || normalized === "invite-only") return "invite_only";
    return null;
}

/**
 * Merges active, pending, muted, and banned community member lists without duplicates,
 * preserving explicit penalty/pending statuses cleanly.
 */
export function mergeManagedMemberLists<
    T extends { userId?: string; status?: string }
>(params: {
    active?: T[];
    pending?: T[];
    muted?: T[];
    banned?: T[];
}): T[] {
    const byUserId = new Map<string, T>();
    const unnamed: T[] = [];

    const insertGroup = (items: T[] | undefined, forcedStatus?: string) => {
        if (!items?.length) return;
        for (const item of items) {
            const normalized = forcedStatus ? { ...item, status: forcedStatus } : item;
            if (!item.userId) {
                unnamed.push(normalized);
                continue;
            }
            byUserId.set(item.userId, normalized);
        }
    };

    insertGroup(params.active);
    insertGroup(params.pending, "pending");
    insertGroup(params.muted, "muted");
    insertGroup(params.banned, "banned");

    return [...byUserId.values(), ...unnamed];
}
