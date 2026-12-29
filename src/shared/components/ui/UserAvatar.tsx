import React, { useState } from "react";
import { cn } from "@/shared/utils/cn";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { isRealAvatarUrl } from "./avatarUtils";

export type AvatarPresenceStatus = "online" | "away" | "busy" | "offline" | "dnd" | "idle";

export interface UserAvatarProps {
    src?: string | null;
    name?: string | null;
    alt?: string;
    className?: string;
    textClassName?: string;
    width?: number;
    height?: number;
    loading?: "lazy" | "eager";
    onClick?: React.MouseEventHandler<HTMLElement>;
    /**
     * Optional presence dot rendered at the bottom-right corner.
     * Pass `true` for online green dot, or a specific status string.
     */
    status?: AvatarPresenceStatus | boolean;
    statusClassName?: string;
    wrapperClassName?: string;
}

const STATUS_COLOR_CLASSES: Record<AvatarPresenceStatus, string> = {
    online: "bg-emerald-500",
    away: "bg-amber-400",
    idle: "bg-amber-400",
    busy: "bg-rose-500",
    dnd: "bg-rose-500",
    offline: "bg-text-faint",
};

/**
 * Unified user avatar across the entire app.
 * Automatically renders the default avatar fallback whenever a user has no avatar,
 * only a legacy placeholder URL, or when the image fails to load.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
    src,
    name,
    alt,
    className = "w-9 h-9",
    width = 40,
    height = 40,
    loading = "lazy",
    onClick,
    status,
    statusClassName,
    wrapperClassName,
}) => {
    const { t } = useTranslation();
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const displayName = name || alt || "";
    const resolvedAlt = alt || displayName || t("common.userFallback");
    const showImage = isRealAvatarUrl(src) && failedSrc !== src;

    const imgElement = showImage ? (
        <img
            src={src}
            alt={resolvedAlt}
            width={width}
            height={height}
            loading={loading}
            decoding="async"
            onClick={onClick}
            onError={() => setFailedSrc(src)}
            className={cn("rounded-full object-cover shrink-0", className)}
        />
    ) : (
        <img
            src="/avatar_default.png"
            alt={resolvedAlt}
            width={width}
            height={height}
            loading={loading}
            decoding="async"
            onClick={onClick}
            className={cn("rounded-full object-cover shrink-0", className)}
        />
    );

    if (!status) {
        return imgElement;
    }

    const resolvedStatus: AvatarPresenceStatus = status === true ? "online" : status;

    return (
        <span className={cn("relative inline-flex shrink-0", wrapperClassName)}>
            {imgElement}
            <span
                aria-hidden="true"
                className={cn(
                    "absolute bottom-0 right-0 w-2 h-2 rounded-full ring-2 ring-surface",
                    STATUS_COLOR_CLASSES[resolvedStatus],
                    statusClassName
                )}
            />
        </span>
    );
};
