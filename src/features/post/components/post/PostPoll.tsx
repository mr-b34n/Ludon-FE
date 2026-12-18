import React, { memo, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { UserAvatar } from "@/shared/components/ui";
import {
    ChartBar as faChartBar,
    Clock as faClock,
    Lock as faLock,
} from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { toast } from "@/shared/store/useToastStore";
import type { PostPollDto } from "@/shared/api/types/post.types";
import { useVotePollMutation } from "../../api/interaction-api";
import {
    applyOptimisticPollVote,
    computeNextPollSelection,
    getPollOptionPercent,
} from "../../helpers/pollHelpers";
import { PostTitle } from "./PostTitle";

export interface PostPollProps {
    postId: string | number;
    poll: PostPollDto;
    title?: string;
    isDetailView?: boolean;
    isSpoiler?: boolean;
    isNsfw?: boolean;
    locked?: boolean;
    onPollChange?: (nextPoll: PostPollDto) => void;
}

export const PostPoll = memo(({
    postId,
    poll,
    title,
    isDetailView = false,
    isSpoiler = false,
    isNsfw = false,
    locked = false,
    onPollChange,
}: PostPollProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const isLoggedIn = useAuthStore((s) => Boolean(s.user));
    const requireVerifiedEmail = useAuthStore((s) => s.requireVerifiedEmail);

    const [pollState, setPollState] = useState<PostPollDto>(poll);
    const isVotingRef = useRef(false);
    const voteMutation = useVotePollMutation();

    useEffect(() => {
        setPollState(poll);
    }, [poll]);

    const isEnded = Boolean(
        pollState.isExpired ||
            (pollState.expiresAt && new Date(pollState.expiresAt).getTime() <= Date.now())
    );
    const isReadOnly = isEnded || locked;
    const hasVoted = pollState.userVotedOptionIds.length > 0;
    const showResults = hasVoted || isReadOnly;

    const maxVotes = pollState.options.reduce(
        (max, opt) => (opt.votesCount > max ? opt.votesCount : max),
        0
    );

    const handleOptionClick = async (e: React.MouseEvent, optionId: string) => {
        e.stopPropagation();
        if (isReadOnly || isVotingRef.current) return;

        if (!isLoggedIn) {
            navigate({ to: "/auth" });
            return;
        }
        if (!requireVerifiedEmail(t("post.poll.voteAction", { defaultValue: "vote on this poll" }))) {
            return;
        }

        const prevPoll = pollState;
        const nextOptionIds = computeNextPollSelection(
            prevPoll.userVotedOptionIds,
            optionId,
            prevPoll.allowMultiple
        );
        const optimistic = applyOptimisticPollVote(prevPoll, nextOptionIds);

        setPollState(optimistic);
        isVotingRef.current = true;
        try {
            const updated = await voteMutation.mutateAsync({
                postId,
                optionIds: nextOptionIds,
            });
            setPollState(updated);
            onPollChange?.(updated);
        } catch (err) {
            setPollState(prevPoll);
            toast.error(
                err instanceof Error && err.message
                    ? err.message
                    : t("post.poll.voteFailed", { defaultValue: "Could not submit vote" })
            );
        } finally {
            isVotingRef.current = false;
        }
    };

    const formatExpiryLabel = () => {
        if (isEnded) {
            return t("post.poll.ended", { defaultValue: "Poll ended" });
        }
        if (!pollState.expiresAt) {
            return t("post.poll.noExpiry", { defaultValue: "Open poll" });
        }
        const diffMs = new Date(pollState.expiresAt).getTime() - Date.now();
        if (diffMs <= 0) return t("post.poll.ended", { defaultValue: "Poll ended" });
        const hours = Math.ceil(diffMs / (1000 * 60 * 60));
        if (hours >= 24) {
            const days = Math.ceil(hours / 24);
            return t("post.poll.daysLeft", { count: days, defaultValue: `${days}d left` });
        }
        return t("post.poll.hoursLeft", { count: hours, defaultValue: `${hours}h left` });
    };

    return (
        <div className="mb-3">
            <div className="mx-auto flex w-fit min-w-[50%] max-w-full flex-col">
                <div className="mb-3 flex flex-col items-center text-center">
                    <PostTitle
                        title={title}
                        isDetailView={isDetailView}
                        isSpoiler={isSpoiler}
                        isNsfw={isNsfw}
                        centered
                        className="mb-1.5"
                    />

                    <div className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] font-medium text-text-muted">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                            <FontAwesomeIcon icon={faChartBar} className="text-xs text-text-faint" />
                            <span>
                                {t("post.poll.votesCount", {
                                    count: pollState.totalVoters,
                                    defaultValue: `${pollState.totalVoters} votes`,
                                })}
                            </span>
                        </span>

                        <span aria-hidden="true" className="text-text-faint/60">
                            ·
                        </span>

                        <span className="inline-flex items-center gap-1 text-text-faint">
                            <FontAwesomeIcon icon={faClock} className="text-xs" />
                            <span>{formatExpiryLabel()}</span>
                        </span>

                        {pollState.allowMultiple && (
                            <>
                                <span aria-hidden="true" className="text-text-faint/60">
                                    ·
                                </span>
                                <span className="text-text-faint">
                                    {t("post.poll.multiChoiceBadge", { defaultValue: "Multiple choice" })}
                                </span>
                            </>
                        )}

                        {locked && (
                            <>
                                <span aria-hidden="true" className="text-text-faint/60">
                                    ·
                                </span>
                                <span className="inline-flex items-center gap-1 text-amber-500">
                                    <FontAwesomeIcon icon={faLock} className="text-[10px]" />
                                    <span>{t("post.locked", { defaultValue: "Locked" })}</span>
                                </span>
                            </>
                        )}
                    </div>
                </div>

                <div
                    className="flex w-full flex-col gap-2"
                    onClick={(e) => e.stopPropagation()}
                >
                    {pollState.options.map((option) => {
                        const isSelected = pollState.userVotedOptionIds.includes(option.id);
                        const percent = getPollOptionPercent(option.votesCount, pollState.totalVoters);
                        const isWinner = isEnded && maxVotes > 0 && option.votesCount === maxVotes;
                        const recentAvatars = (option.recentVoterAvatars ?? []).slice(0, 3);
                        const avatarLayerClasses = ["relative z-30", "relative z-20", "relative z-10"];

                        return (
                            <button
                                key={option.id}
                                type="button"
                                disabled={isReadOnly}
                                aria-pressed={isSelected}
                                onClick={(e) => handleOptionClick(e, option.id)}
                                className={`relative w-full text-left rounded-full overflow-hidden transition-[background-color,color] px-4 py-2.5 text-xs sm:text-[13px] bg-surface-inner/85 dark:bg-surface-inner ${
                                    isSelected ? "text-primary-hover dark:text-sky-300" : "text-text/90"
                                } ${isReadOnly ? "cursor-default" : "cursor-pointer hover:bg-surface-hover"}`}
                            >
                                {showResults && (
                                    <span
                                        aria-hidden="true"
                                        style={{ width: `${percent}%` }}
                                        className={`absolute inset-y-0 left-0 transition-[width] duration-300 ease-out ${
                                            isSelected
                                                ? "bg-primary/[0.15] dark:bg-primary/20"
                                                : isWinner
                                                ? "bg-slate-900/[0.10] dark:bg-white/[0.12]"
                                                : "bg-slate-900/[0.05] dark:bg-white/[0.06]"
                                        }`}
                                    />
                                )}

                                <div className="relative z-10 flex items-center justify-between gap-3">
                                    <span
                                        className={`line-clamp-2 break-words min-w-0 ${
                                            isSelected
                                                ? "font-semibold text-primary-hover dark:text-sky-300"
                                                : isWinner
                                                ? "font-semibold text-text"
                                                : "font-medium text-text/90"
                                        }`}
                                    >
                                        {option.label}
                                    </span>

                                    {(recentAvatars.length > 0 || showResults) && (
                                        <div className="flex items-center gap-2 shrink-0">
                                            {recentAvatars.length > 0 && (
                                                <div className="flex items-center -space-x-1.5" aria-hidden="true">
                                                    {recentAvatars.map((avatarUrl, idx) => (
                                                        <UserAvatar
                                                            key={`${option.id}-voter-${idx}`}
                                                            src={avatarUrl}
                                                            className={`w-[22px] h-[22px] ${avatarLayerClasses[idx] ?? "relative z-0"}`}
                                                        />
                                                    ))}
                                                </div>
                                            )}

                                            {showResults && (
                                                <span
                                                    className={`tabular-nums text-[11px] sm:text-xs font-semibold ${
                                                        isSelected
                                                            ? "text-primary-hover dark:text-sky-300"
                                                            : isWinner
                                                            ? "text-text"
                                                            : "text-text-muted"
                                                    }`}
                                                >
                                                    {pollState.allowMultiple
                                                        ? t("post.poll.optionVotesCount", {
                                                              count: option.votesCount,
                                                              defaultValue: `${option.votesCount} votes`,
                                                          })
                                                        : `${percent}%`}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
});
