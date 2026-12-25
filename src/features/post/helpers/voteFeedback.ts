import {
    DAILY_VOTE_LIMIT_CODES,
    DOWNVOTE_REJECTION_CODES,
    DTT_CAPS,
} from "@/shared/constants/credibilityRanks";
import { translate, type TranslateFn } from "@/shared/hooks/useTranslate";
import type { MyCredibilityResponseDto } from "@/shared/api/types/credibility.types";

const VOTE_ERROR_KEY_MAP: Record<string, string> = {
    [DOWNVOTE_REJECTION_CODES.RANK_REQUIRED]: "profile.credibility.voting.errors.DOWNVOTE_RANK_REQUIRED",
    [DOWNVOTE_REJECTION_CODES.ACCOUNT_TOO_NEW]: "profile.credibility.voting.errors.DOWNVOTE_ACCOUNT_TOO_NEW",
    [DOWNVOTE_REJECTION_CODES.EMAIL_UNVERIFIED]: "profile.credibility.voting.errors.DOWNVOTE_EMAIL_UNVERIFIED",
    [DAILY_VOTE_LIMIT_CODES.UPVOTE_LIMIT_REACHED]: "profile.credibility.voting.errors.DAILY_UPVOTE_LIMIT_REACHED",
    [DAILY_VOTE_LIMIT_CODES.DOWNVOTE_LIMIT_REACHED]: "profile.credibility.voting.errors.DAILY_DOWNVOTE_LIMIT_REACHED",
};

/**
 * Extracts backend `errorCode` / `code` from an `ApiError` or error-like payload.
 */
export function extractVoteErrorCode(err: unknown): string | null {
    if (!err || typeof err !== "object") return null;
    const data = (err as { data?: unknown }).data;
    if (data && typeof data === "object") {
        const record = data as { errorCode?: unknown; code?: unknown };
        if (typeof record.errorCode === "string" && record.errorCode) {
            return record.errorCode;
        }
        if (typeof record.code === "string" && record.code) {
            return record.code;
        }
    }
    const directCode = (err as { errorCode?: unknown }).errorCode;
    return typeof directCode === "string" && directCode ? directCode : null;
}

/**
 * Maps backend 403 downvote-gating reason codes and 429 daily quota errors
 * to localized credibility toast messages.
 */
export function getVoteErrorMessage(
    err: unknown,
    t: TranslateFn = translate,
    fallbackKey = "post.voteFailed"
): string {
    const errorCode = extractVoteErrorCode(err);
    if (errorCode && VOTE_ERROR_KEY_MAP[errorCode]) {
        return t(VOTE_ERROR_KEY_MAP[errorCode]);
    }

    const status = err && typeof err === "object" ? (err as { status?: unknown }).status : undefined;
    if (status === 429) {
        return t("profile.credibility.voting.errors.RATE_LIMIT_429");
    }

    if (err instanceof Error && err.message) {
        return err.message;
    }

    return t(fallbackKey);
}

/**
 * Returns whether the current user is exempt from the -1 DTT downvote friction
 * (Rank >= 7 Authority or holding the `community_moderator` badge).
 */
export function isDownvoteFrictionExempt(
    credibility?: Partial<MyCredibilityResponseDto> | null,
    hasCommunityModBadge = false
): boolean {
    if (hasCommunityModBadge) return true;
    if (credibility?.downvoteEligibility?.isFrictionExempt !== undefined) {
        return Boolean(credibility.downvoteEligibility.isFrictionExempt);
    }
    const rankObj = credibility?.currentRank;
    const rankLevel =
        typeof rankObj === "number"
            ? rankObj
            : typeof rankObj?.rank === "number"
            ? rankObj.rank
            : undefined;
    if (typeof rankLevel === "number") {
        return rankLevel >= DTT_CAPS.AUTHORITY_FRICTION_EXEMPT_RANK;
    }
    return false;
}
