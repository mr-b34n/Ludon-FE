import { useEffect, useState } from "react";
import { Clock, UserCheck, UserMinus, UserPlus } from "@phosphor-icons/react";
import { UserAvatar } from "@/shared/components/ui/UserAvatar";
import type { SearchUser } from "../../types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

interface SearchUsersSectionProps {
    users: SearchUser[];
    currentUserId?: string;
    pendingActionUserIds?: Set<string>;
    showViewAll: boolean;
    totalUsers: number;
    onViewAll: () => void;
    onOpenProfile: (profileParam: string) => void;
    onToggleFriend: (user: SearchUser) => void;
    t: TranslateFn;
}

export function SearchUsersSection({
    users,
    currentUserId,
    pendingActionUserIds,
    showViewAll,
    totalUsers,
    onViewAll,
    onOpenProfile,
    onToggleFriend,
    t,
}: SearchUsersSectionProps) {
    const [confirmUnfriendUserId, setConfirmUnfriendUserId] = useState<string | null>(null);

    useEffect(() => {
        if (!confirmUnfriendUserId) return;
        const timer = window.setTimeout(() => setConfirmUnfriendUserId(null), 3500);
        return () => window.clearTimeout(timer);
    }, [confirmUnfriendUserId]);

    if (users.length === 0) return null;

    return (
        <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    {t("search.usersTitle")}
                </h2>
                {showViewAll && (
                    <button
                        type="button"
                        onClick={onViewAll}
                        className="text-xs text-text-muted hover:text-text transition-colors cursor-pointer"
                    >
                        {t("search.viewAllWithCount", { count: totalUsers })}
                    </button>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {users.map((user) => {
                    const profileParam = user.username ? user.username.replace(/^@/, "") : user.id;
                    const isSelf = Boolean(currentUserId && user.id === currentUserId);
                    const isMutating = Boolean(pendingActionUserIds?.has(user.id));
                    const isConfirmingUnfriend = Boolean(user.isFriend && confirmUnfriendUserId === user.id);
                    const friendLabel = isConfirmingUnfriend
                        ? t("profile.unfriend")
                        : user.isFriend
                          ? t("search.friend")
                          : user.isPending
                            ? t("search.pendingRequest")
                            : t("search.addFriend");

                    return (
                        <div
                            key={user.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => onOpenProfile(profileParam)}
                            onKeyDown={(e) => {
                                if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                                    e.preventDefault();
                                    onOpenProfile(profileParam);
                                }
                            }}
                            className="group flex items-center justify-between p-3 rounded-xl bg-surface hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <div className="flex items-center gap-3 min-w-0">
                                <UserAvatar
                                    src={user.avatarUrl || user.avatar}
                                    name={user.name || user.username}
                                    status={Boolean(user.isOnline)}
                                    className="w-10 h-10"
                                    textClassName="text-sm"
                                />
                                <div className="flex flex-col min-w-0">
                                    <div className="flex items-center gap-1.5">
                                        <h3 className="text-xs sm:text-sm font-semibold text-text truncate">{user.name}</h3>
                                        {user.badge && (
                                            <span className="px-1.5 py-0.2 rounded text-[10px] text-text-faint bg-surface-inner">
                                                {user.badge}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1.5 text-[11px] text-text-faint truncate">
                                        {user.username && <span>{user.username}</span>}
                                        {user.favoriteGame && (
                                            <>
                                                {user.username && <span>·</span>}
                                                <span className="truncate">{user.favoriteGame}</span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {!isSelf && (
                                <button
                                    type="button"
                                    disabled={isMutating}
                                    aria-label={friendLabel}
                                    title={friendLabel}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (isMutating) return;
                                        if (user.isFriend && !isConfirmingUnfriend) {
                                            setConfirmUnfriendUserId(user.id);
                                            return;
                                        }
                                        setConfirmUnfriendUserId(null);
                                        onToggleFriend(user);
                                    }}
                                    className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                                        isConfirmingUnfriend
                                            ? "bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                                            : user.isFriend
                                              ? "bg-surface-inner text-text-muted hover:text-rose-400"
                                              : user.isPending
                                                ? "bg-surface-inner text-amber-400/90"
                                                : "bg-surface-inner hover:bg-surface-hover text-text"
                                    }`}
                                >
                                    {isConfirmingUnfriend ? (
                                        <UserMinus className="w-3 h-3" />
                                    ) : user.isFriend ? (
                                        <UserCheck className="w-3 h-3" />
                                    ) : user.isPending ? (
                                        <Clock className="w-3 h-3" />
                                    ) : (
                                        <UserPlus className="w-3 h-3" />
                                    )}
                                    <span className="hidden sm:inline">
                                        {friendLabel}
                                    </span>
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
