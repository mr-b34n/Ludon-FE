import { useState, useMemo } from "react";
import type { ProfileIdentity, ProfileStatus } from "../types";
import type { UserProfileDto } from "@/shared/api/types";
import { translate } from "@/shared/hooks/useTranslate";

const VALID_PROFILE_STATUSES = new Set<ProfileStatus>(["online", "in-game", "offline"]);

function resolveProfileStatus(rawStatus: unknown, isBanned: boolean): ProfileStatus {
    if (isBanned) return "offline";
    if (typeof rawStatus === "string" && VALID_PROFILE_STATUSES.has(rawStatus as ProfileStatus)) {
        return rawStatus as ProfileStatus;
    }
    return "online";
}

interface UseProfileIdentityArgs {
    userId: string;
    isOwnProfile: boolean;
    currentAuthor: string;
    remoteProfile?: UserProfileDto | null;
}

/**
 * Resolves display identity (name/username/bio/status) for the profile being viewed,
 * and keeps local editable copies in sync whenever the viewed profile or remote data changes.
 */
export function useProfileIdentity({ userId, isOwnProfile, currentAuthor, remoteProfile }: UseProfileIdentityArgs) {
    const initial = useMemo<ProfileIdentity>(() => {
        const resolvedAvatarUrl =
            remoteProfile?.avatarUrl ||
            (remoteProfile as Record<string, unknown> | null)?.avatar_url as string | undefined ||
            (remoteProfile as Record<string, unknown> | null)?.avatar as string | undefined;

        const resolvedCoverUrl =
            remoteProfile?.coverUrl ||
            (remoteProfile as Record<string, unknown> | null)?.cover_url as string | undefined ||
            (remoteProfile as Record<string, unknown> | null)?.cover as string | undefined;

        const resolvedBio = typeof remoteProfile?.bio === "object" && remoteProfile?.bio !== null
            ? JSON.stringify(remoteProfile.bio)
            : (remoteProfile?.bio as string) || "";

        const isBanned = (remoteProfile as Record<string, unknown> | null)?.isBanned === true || remoteProfile?.status === "banned";
        const banReason = (remoteProfile as Record<string, unknown> | null)?.banReason as string | undefined;
        const archived = remoteProfile?.archived === true || remoteProfile?.status === "archived";
        const resolvedStatus = resolveProfileStatus(remoteProfile?.status, isBanned);
        const rawLifetime = remoteProfile?.lifetimeDttEarned;
        const resolvedLifetime =
            typeof rawLifetime === "number"
                ? rawLifetime
                : typeof rawLifetime === "string" && rawLifetime.trim() !== "" && Number.isFinite(Number(rawLifetime))
                ? Number(rawLifetime)
                : undefined;

        if (isOwnProfile) {
            return {
                name: remoteProfile?.name || remoteProfile?.username || currentAuthor,
                username: remoteProfile?.username
                    ? `@${remoteProfile.username}`
                    : `@${currentAuthor}`,
                bio: resolvedBio,
                status: resolvedStatus,
                rank: remoteProfile?.rank ?? null,
                dttBalance: typeof remoteProfile?.dttBalance === "number" ? remoteProfile.dttBalance : undefined,
                currentRank: typeof remoteProfile?.currentRank === "number" ? remoteProfile.currentRank : undefined,
                lifetimeDttEarned: resolvedLifetime,
                pinnedBadges: Array.isArray(remoteProfile?.pinnedBadges) ? remoteProfile.pinnedBadges : undefined,
                avatarUrl: resolvedAvatarUrl,
                coverUrl: resolvedCoverUrl,
                createdAt: remoteProfile?.createdAt,
                isBanned,
                banReason,
                archived,
            };
        }
        return {
            name: remoteProfile?.name || remoteProfile?.username || userId?.replace(/^@/, "") || translate("profile.defaultGamerName"),
            username: remoteProfile?.username
                ? `@${remoteProfile.username}`
                : (userId?.startsWith("@") ? userId : `@${userId || "gamer"}`),
            bio: resolvedBio,
            status: resolvedStatus,
            rank: remoteProfile?.rank ?? null,
            dttBalance: typeof remoteProfile?.dttBalance === "number" ? remoteProfile.dttBalance : undefined,
            currentRank: typeof remoteProfile?.currentRank === "number" ? remoteProfile.currentRank : undefined,
            lifetimeDttEarned: resolvedLifetime,
            pinnedBadges: Array.isArray(remoteProfile?.pinnedBadges) ? remoteProfile.pinnedBadges : undefined,
            avatarUrl: resolvedAvatarUrl,
            coverUrl: resolvedCoverUrl,
            createdAt: remoteProfile?.createdAt,
            isBanned,
            banReason,
            archived,
        };
    }, [userId, isOwnProfile, currentAuthor, remoteProfile]);

    const [prevInitial, setPrevInitial] = useState<ProfileIdentity>(initial);
    const [identity, setIdentity] = useState<ProfileIdentity>(initial);

    if (initial !== prevInitial) {
        setPrevInitial(initial);
        setIdentity(initial);
    }

    return { identity, setIdentity };
}
