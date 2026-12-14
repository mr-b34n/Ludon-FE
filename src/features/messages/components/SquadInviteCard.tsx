import React from "react";
import {
    Check,
    UsersThree,
    Microphone,
    ArrowSquareOut,
} from "@phosphor-icons/react";
import type { DirectMessageDto } from "@/shared/api/types";
import { Spinner } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";

interface SquadInviteCardProps {
    message: DirectMessageDto;
    isMine: boolean;
    formattedTime: string;
    isJoining: boolean;
    onJoinSquad: (squadId: string) => void;
    onOpenSquad: () => void;
}

export const SquadInviteCard: React.FC<SquadInviteCardProps> = ({
    message,
    isMine,
    formattedTime,
    isJoining,
    onJoinSquad,
    onOpenSquad,
}) => {
    const { t } = useTranslation();
    const squad = message.squadInvite ?? null;

    const isFull = squad ? squad.status === "full" || squad.memberCount >= squad.maxMembers : false;
    const isClosed = squad ? squad.status === "closed" : false;
    const canJoin = Boolean(squad && !squad.isJoined && squad.status === "open" && !isFull);

    const statusLabel = !squad
        ? null
        : isClosed
          ? t("messages.thread.inviteStatusClosed")
          : isFull
            ? t("messages.thread.inviteStatusFull")
            : t("messages.thread.inviteStatusOpen");

    return (
        <div
            className={cn(
                "w-[272px] sm:w-[304px] rounded-[20px] overflow-hidden bg-surface dark:bg-surface-inner shadow-none text-text",
                isMine
                    ? "rounded-br-[6px] ring-1 ring-primary/40 dark:ring-primary/45"
                    : "rounded-bl-[6px] ring-1 ring-border dark:ring-white/[0.08]"
            )}
        >
            {/* Tinted Header Strip */}
            <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-primary-soft/60 dark:bg-primary/12 border-b border-border-subtle/80 dark:border-white/[0.06]">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                    <UsersThree className="size-3.5" />
                    <span>{t("messages.thread.inviteBadge")}</span>
                </span>
                {statusLabel && (
                    <span
                        className={cn(
                            "px-2 py-0.5 rounded-full text-[10px] font-semibold",
                            isClosed
                                ? "bg-surface-inner dark:bg-surface text-text-faint"
                                : isFull
                                  ? "bg-amber-500/15 text-amber-700 dark:bg-gold-500/15 dark:text-gold-400"
                                  : "bg-emerald-500/12 text-emerald-700 dark:bg-success-500/15 dark:text-success-400"
                        )}
                    >
                        {statusLabel}
                    </span>
                )}
            </div>

            <div className="p-3.5 space-y-2.5">
                {!squad ? (
                    <p className="text-xs text-text-muted leading-relaxed">
                        {t("messages.thread.inviteUnavailable")}
                    </p>
                ) : (
                    <>
                        <div className="space-y-1">
                            <p className="text-[11px] font-semibold text-text-faint truncate">
                                {squad.gameName}
                            </p>
                            <p className="text-sm font-bold text-text leading-snug line-clamp-2">
                                {squad.title}
                            </p>
                        </div>

                        {/* Metadata chips */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
                            <span className="px-2 py-0.5 rounded-lg bg-surface-inner dark:bg-surface font-medium">
                                {squad.region}
                            </span>
                            {squad.rankRequirement && (
                                <span className="px-2 py-0.5 rounded-lg bg-surface-inner dark:bg-surface font-medium truncate max-w-[120px]">
                                    {squad.rankRequirement}
                                </span>
                            )}
                            {squad.micRequired && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface-inner dark:bg-surface font-medium">
                                    <Microphone className="size-3 text-primary" />
                                    <span>{t("messages.thread.inviteMic")}</span>
                                </span>
                            )}
                            <span className="ml-auto font-semibold text-text tabular-nums">
                                {squad.memberCount}/{squad.maxMembers}
                            </span>
                        </div>

                        {/* Action row */}
                        <div className="pt-0.5 flex items-center gap-2">
                            {squad.isJoined ? (
                                <button
                                    type="button"
                                    onClick={onOpenSquad}
                                    className="flex-1 h-8 rounded-xl bg-emerald-500/12 text-emerald-700 dark:bg-success-500/15 dark:text-success-400 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                >
                                    <Check weight="bold" className="size-3.5" />
                                    <span>{t("messages.thread.inviteJoined")}</span>
                                </button>
                            ) : canJoin ? (
                                <button
                                    type="button"
                                    disabled={isJoining}
                                    onClick={() => onJoinSquad(squad.id)}
                                    className="flex-1 h-8 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                >
                                    {isJoining && <Spinner size={14} />}
                                    <span>
                                        {isJoining
                                            ? t("messages.thread.inviteJoining")
                                            : t("messages.thread.inviteJoinButton")}
                                    </span>
                                </button>
                            ) : (
                                <div className="flex-1 h-8 rounded-xl bg-surface-inner dark:bg-surface text-text-faint text-xs font-semibold flex items-center justify-center">
                                    {isClosed
                                        ? t("messages.thread.inviteClosed")
                                        : t("messages.thread.inviteFull")}
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={onOpenSquad}
                                aria-label={t("messages.thread.inviteOpenSquad")}
                                title={t("messages.thread.inviteOpenSquad")}
                                className="w-8 h-8 rounded-xl bg-surface-inner dark:bg-surface hover:bg-surface-hover text-text-muted hover:text-text flex items-center justify-center cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                            >
                                <ArrowSquareOut weight="bold" className="size-4" />
                            </button>
                        </div>
                    </>
                )}

                {/* Footer time (read receipt unified below outgoing messages in ChatThread) */}
                <div className="flex items-center justify-end text-[10.5px] leading-none text-text-faint tabular-nums select-none">
                    <span>{formattedTime}</span>
                </div>
            </div>
        </div>
    );
};
