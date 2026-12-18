import { extractPostLinksFromText, parsePostLink, type PostType } from "@/features/post";

export type ComposerTab = "standard" | "poll";

export interface UnifiedComposerValidationInput {
    tab: ComposerTab;
    title: string;
    content: string;
    hasDetectedLink: boolean;
    trimmedPollOptions: string[];
}

export interface UnifiedComposerValidationResult {
    effectiveType: PostType;
    isTitleValid: boolean;
    isContentValid: boolean;
    isPollValid: boolean;
    hasValidContent: boolean;
}

/**
 * Validates unified Post (standard + auto-detected link) and Poll composer state.
 */
export function validateUnifiedComposer({
    tab,
    title,
    content,
    hasDetectedLink,
    trimmedPollOptions,
}: UnifiedComposerValidationInput): UnifiedComposerValidationResult {
    const titleLen = title.trim().length;
    const contentLen = content.trim().length;
    const isPoll = tab === "poll";
    const effectiveType: PostType = isPoll ? "poll" : hasDetectedLink ? "link" : "standard";

    const isTitleValid = isPoll
        ? titleLen >= 1 && titleLen <= 200
        : hasDetectedLink
          ? titleLen <= 200
          : titleLen === 0 || (titleLen >= 6 && titleLen <= 200);

    const isContentValid = isPoll || hasDetectedLink
        ? contentLen <= 10000
        : contentLen >= 10 && contentLen <= 10000;

    const isPollValid =
        !isPoll ||
        (trimmedPollOptions.length >= 2 &&
            trimmedPollOptions.length <= 6 &&
            new Set(trimmedPollOptions.map((o) => o.toLowerCase())).size === trimmedPollOptions.length &&
            trimmedPollOptions.every((o) => o.length <= 100));

    return {
        effectiveType,
        isTitleValid,
        isContentValid,
        isPollValid,
        hasValidContent: isTitleValid && isContentValid && isPollValid,
    };
}

/**
 * Retains only dismissed link URLs that are still present in the current content,
 * so deleting and re-pasting a URL re-triggers auto-detection.
 */
export function pruneDismissedUrls(dismissedUrls: string[], content: string): string[] {
    if (dismissedUrls.length === 0) return dismissedUrls;
    const activeSet = new Set(extractPostLinksFromText(content).map((l) => l.url));
    const next = dismissedUrls.filter((url) => activeSet.has(url));
    return next.length === dismissedUrls.length ? dismissedUrls : next;
}

/**
 * Migrates a legacy "link" draft's standalone linkUrl into the unified content editor.
 */
export function mergeLegacyLinkIntoContent(content: string, legacyLinkUrl: string): string {
    const trimmedUrl = legacyLinkUrl.trim();
    if (!trimmedUrl) return content;

    const parsed = parsePostLink(trimmedUrl);
    const normalized = parsed?.url ?? trimmedUrl;
    const existingUrls = new Set(extractPostLinksFromText(content).map((l) => l.url));
    if (existingUrls.has(normalized) || content.includes(trimmedUrl)) {
        return content;
    }

    return content.trim() ? `${content}\n${trimmedUrl}` : trimmedUrl;
}
