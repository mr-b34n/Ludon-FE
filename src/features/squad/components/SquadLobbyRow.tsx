import React, { useEffect, useRef, useState } from "react";
import {
    Microphone,
    DiscordLogo,
    Globe,
    Trophy,
    SignIn,
    SignOut,
    Trash,
    UserMinus,
    ChatCircleDots,
    Crown,
    LockKey,
    LockKeyOpen,
    CaretDown,
} from "@phosphor-icons/react";
import type { SquadDto, UpdateSquadAccessDto } from "@/shared/api/types";
import { Spinner, UserAvatar } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import { cn } from "@/shared/utils/cn";
import {
    buildSlotTelemetry,
    parseSquadVoiceMeta,
    type SquadGameVisual,
} from "../utils/squadHelpers";
import { SquadAccessPanel } from "./SquadAccessPanel";

export interface SquadLobbyRowProps {
    squad: SquadDto;
    visual: SquadGameVisual;
    currentUserId?: string;
    isExpanded: boolean;
    isBusy: boolean;
    onToggleExpand: (squadId: string) => void;
    onJoin: (squadId: string) => void;
    onLeave: (squadId: string) => void;
    onKick: (squadId: string, targetUserId: string) => void;
    onToggleStatus: (squad: SquadDto) => void;
    onUpdateAccess: (squadId: string, data: UpdateSquadAccessDto) => Promise<void>;
    onDelete: (squadId: string) => void;
    onMessageLeader: (leaderId: string) => void;
    onOpenProfile: (username: string) => void;
}

interface SquadDeleteControlProps {
    isBusy: boolean;
    onDelete: () => void;
    confirmLabel: string;
    cancelLabel: string;
    deleteLabel: string;
}

const SquadDeleteControl: React.FC<SquadDeleteControlProps> = ({
    isBusy,
    onDelete,
    confirmLabel,
    cancelLabel,
    deleteLabel,
}) => {
    const [confirming, setConfirming] = useState(false);
    const [confirmArmed, setConfirmArmed] = useState(false);
    const armTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (armTimerRef.current !== null) {
                window.clearTimeout(armTimerRef.current);
            }
        };
    }, []);

    const handleStartConfirm = () => {
        if (armTimerRef.current !== null) {
            window.clearTimeout(armTimerRef.current);
        }
        setConfirming(true);
        setConfirmArmed(false);
        armTimerRef.current = window.setTimeout(() => {
            setConfirmArmed(true);
        }, 350);
    };

    const handleCancelConfirm = () => {
        if (armTimerRef.current !== null) {
            window.clearTimeout(armTimerRef.current);
        }
        setConfirming(false);
        setConfirmArmed(false);
    };

    if (confirming) {
        return (
            <div className="inline-flex items-center gap-1.5">
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleCancelConfirm}
                    className="h-7 px-2.5 rounded-full bg-slate-200/80 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:hover:bg-white/16 dark:text-white/80 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                    {cancelLabel}
                </button>
                <button
                    type="button"
                    disabled={isBusy || !confirmArmed}
                    onClick={() => {
                        handleCancelConfirm();
                        onDelete();
                    }}
                    className="h-7 px-3 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                    {confirmLabel}
                </button>
            </div>
        );
    }

    return (
        <button
            type="button"
            disabled={isBusy}
            onClick={handleStartConfirm}
            className="h-7 px-3 rounded-full bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 dark:text-rose-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
        >
            <Trash className="size-3.5" />
            <span>{deleteLabel}</span>
        </button>
    );
};

interface SquadKickControlProps {
    memberName: string;
    isBusy: boolean;
    onConfirmKick: () => void;
    kickLabel: string;
    confirmLabel: string;
    cancelLabel: string;
    kickTitle: string;
    kickAria: string;
}

const SquadKickControl: React.FC<SquadKickControlProps> = ({
    memberName,
    isBusy,
    onConfirmKick,
    kickLabel,
    confirmLabel,
    cancelLabel,
    kickTitle,
    kickAria,
}) => {
    const [confirming, setConfirming] = useState(false);

    if (confirming) {
        return (
            <div className="inline-flex items-center gap-1 ml-0.5">
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setConfirming(false)}
                    className="h-5 px-2 rounded-full bg-slate-200/85 hover:bg-slate-200 text-slate-700 dark:bg-white/12 dark:hover:bg-white/20 dark:text-white/85 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                    {cancelLabel}
                </button>
                <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                        setConfirming(false);
                        onConfirmKick();
                    }}
                    aria-label={kickAria}
                    className="h-5 px-2 rounded-full bg-rose-500 hover:bg-rose-600 text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                    {confirmLabel}
                </button>
            </div>
        );
    }

    return (
        <button
            type="button"
            disabled={isBusy}
            onClick={() => setConfirming(true)}
            title={kickTitle}
            aria-label={kickAria || memberName}
            className="h-5 px-2 ml-0.5 rounded-full bg-rose-500/12 hover:bg-rose-500/22 text-rose-700 dark:bg-rose-500/18 dark:hover:bg-rose-500/30 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
        >
            <UserMinus weight="bold" className="size-3" />
            <span>{kickLabel}</span>
        </button>
    );
};

const SquadLobbyRowComponent: React.FC<SquadLobbyRowProps> = ({
    squad,
    visual,
    currentUserId,
    isExpanded,
    isBusy,
    onToggleExpand,
    onJoin,
    onLeave,
    onKick,
    onToggleStatus,
    onUpdateAccess,
    onDelete,
    onMessageLeader,
    onOpenProfile,
}) => {
    const { t } = useTranslation();

    const isLeader = Boolean(squad.isLeader || (currentUserId && squad.leaderId === currentUserId));
    const isJoined = squad.isJoined || isLeader;
    const slots = buildSlotTelemetry(squad.memberCount, squad.maxMembers, squad.status);
    const voiceMeta = parseSquadVoiceMeta(squad.micRequired, squad.description, t, squad.voiceChannel);

    const handlePrimaryAction = () => {
        if (isJoined) {
            onLeave(squad.id);
        } else if (squad.status === "open") {
            onJoin(squad.id);
        }
    };

    return (
        <article
            className={cn(
                "group relative w-full rounded-2xl overflow-hidden transition-colors duration-150",
                squad.status === "closed" && "opacity-70"
            )}
        >
            {/* Unified Borderless Tonal Gradient Backdrop (No Border, No Left Stripe, Zero Shadows) */}
            <div className={cn("absolute inset-0 bg-gradient-to-r", visual.gradientClass)} aria-hidden="true" />

            {/* Collapsed Header: Clear 2-Zone Hierarchy (Left: Title + Clean Meta | Right: Slots + Flat Action) */}
            <div className="relative z-10 px-4 py-3 sm:px-5 sm:py-3.5 flex items-center justify-between gap-3">
                <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => onToggleExpand(squad.id)}
                    className="min-w-0 flex-1 flex items-center justify-between gap-4 text-left cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                >
                    {/* Focus Zone 1: Room Title (Primary) + Soft Game Name & Key Requirements */}
                    <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <h3 className="text-[15px] font-bold text-slate-900 dark:text-white truncate leading-snug">
                                {squad.title}
                            </h3>
                            {isLeader && (
                                <Crown
                                    className="size-3.5 text-amber-600 dark:text-amber-400 shrink-0"
                                    weight="fill"
                                    aria-label={t("squad.row.leaderAria")}
                                />
                            )}
                        </div>

                        <div className="flex items-center gap-x-2.5 gap-y-0.5 flex-wrap text-xs text-slate-700/85 dark:text-white/60 font-medium">
                            <span className="font-semibold text-slate-900/90 dark:text-white/75 truncate max-w-[180px]">
                                {squad.gameName}
                            </span>

                            <span className="text-slate-900/25 dark:text-white/30" aria-hidden="true">•</span>

                            <span className="inline-flex items-center gap-1 shrink-0">
                                <Globe className="size-3.5 text-sky-700 dark:text-sky-300" />
                                <span>{squad.region}</span>
                            </span>

                            {voiceMeta.label && (
                                <>
                                    <span className="text-slate-900/25 dark:text-white/30" aria-hidden="true">•</span>
                                    <span
                                        className={cn(
                                            "inline-flex items-center gap-1 shrink-0 font-semibold",
                                            voiceMeta.channel === "discord"
                                                ? "text-indigo-700 dark:text-indigo-300"
                                                : "text-emerald-800 dark:text-emerald-300"
                                        )}
                                    >
                                        {voiceMeta.channel === "discord" ? (
                                            <DiscordLogo className="size-3.5" weight="fill" />
                                        ) : (
                                            <Microphone className="size-3.5" weight="fill" />
                                        )}
                                        <span>{voiceMeta.label}</span>
                                    </span>
                                </>
                            )}

                            {squad.rankRequirement && (
                                <>
                                    <span className="text-slate-900/25 dark:text-white/30" aria-hidden="true">•</span>
                                    <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 shrink-0 font-semibold">
                                        <Trophy className="size-3.5" weight="fill" />
                                        <span className="max-w-[120px] truncate">{squad.rankRequirement}</span>
                                    </span>
                                </>
                            )}

                            {slots.isClosed && (
                                <>
                                    <span className="text-slate-900/25 dark:text-white/30" aria-hidden="true">•</span>
                                    <span className="text-slate-600 dark:text-white/45">{t("squad.row.closed")}</span>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Focus Zone 2: Calm Slot Counter + Compact Track */}
                    <div
                        className="flex flex-col items-end gap-1 shrink-0 min-w-[44px]"
                        aria-label={t("squad.row.slotsAria", { filled: slots.filled, total: slots.total })}
                    >
                        <span
                            className={cn(
                                "text-sm font-extrabold tabular-nums leading-none",
                                slots.isFull ? "text-amber-700 dark:text-amber-300" : "text-slate-900 dark:text-white"
                            )}
                        >
                            {slots.filled}/{slots.total}
                        </span>

                        {slots.mode === "pips" ? (
                            <div className="hidden sm:flex items-center gap-0.5" aria-hidden="true">
                                {Array.from({ length: slots.total }).map((_, idx) => {
                                    const filled = idx < slots.filled;
                                    return (
                                        <span
                                            key={idx}
                                            className={cn(
                                                "w-2 h-1 rounded-full transition-colors",
                                                filled
                                                    ? slots.isFull
                                                        ? "bg-amber-600 dark:bg-amber-400"
                                                        : "bg-primary"
                                                    : "bg-slate-900/15 dark:bg-white/20"
                                            )}
                                        />
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="hidden sm:block w-12 h-1 rounded-full bg-slate-900/15 dark:bg-white/20 overflow-hidden" aria-hidden="true">
                                <div
                                    className={cn(
                                        "h-full rounded-full transition-all",
                                        slots.isFull ? "bg-amber-600 dark:bg-amber-400" : "bg-primary"
                                    )}
                                    style={{ width: `${slots.fillPercent}%` }}
                                />
                            </div>
                        )}
                    </div>
                </button>

                {/* Focus Zone 3: Flat Action Button + Expand Toggle */}
                <div className="flex items-center gap-1.5 shrink-0">
                    {isJoined ? (
                        <button
                            type="button"
                            disabled={isBusy}
                            onClick={handlePrimaryAction}
                            className="h-8 px-3.5 rounded-full bg-slate-900/6 hover:bg-rose-600 text-slate-700 hover:text-white dark:bg-white/12 dark:hover:bg-rose-500/85 dark:text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {isBusy ? (
                                <Spinner size="xs" />
                            ) : (
                                <SignOut weight="bold" className="size-3.5" />
                            )}
                            <span>{t("squad.row.leave")}</span>
                        </button>
                    ) : squad.status === "open" ? (
                        <button
                            type="button"
                            disabled={isBusy}
                            onClick={handlePrimaryAction}
                            className="h-8 px-4 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {isBusy ? (
                                <Spinner size="xs" />
                            ) : (
                                <SignIn className="size-3.5" weight="bold" />
                            )}
                            <span>{t("squad.row.join")}</span>
                        </button>
                    ) : (
                        <span className="h-8 px-3 rounded-full bg-slate-900/8 text-slate-600 dark:bg-white/8 dark:text-white/45 text-xs font-bold inline-flex items-center">
                            {slots.isClosed ? t("squad.row.closed") : t("squad.row.full")}
                        </span>
                    )}

                    <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={squad.title}
                        onClick={() => onToggleExpand(squad.id)}
                        className={cn(
                            "size-7 rounded-full flex items-center justify-center text-slate-600/70 hover:text-slate-900 dark:text-white/45 dark:hover:text-white transition-transform duration-200 cursor-pointer",
                            isExpanded && "rotate-180 text-slate-900 dark:text-white"
                        )}
                    >
                        <CaretDown weight="bold" className="size-3.5" />
                    </button>
                </div>
            </div>

            {/* Expanded Detail Panel: Translucent Wash Matching Dark Mode */}
            {isExpanded && (
                <div
                    onClick={(e) => e.stopPropagation()}
                    className="relative z-10 bg-slate-900/[0.045] dark:bg-black/30 px-4 sm:px-5 py-3.5 space-y-3"
                >
                    {/* Private Discord Link / Room Code Panel */}
                    <SquadAccessPanel
                        squad={squad}
                        isLeader={isLeader}
                        isBusy={isBusy}
                        onUpdateAccess={onUpdateAccess}
                    />

                    {voiceMeta.cleanDescription && (
                        <p className="text-xs text-slate-700 dark:text-white/80 leading-relaxed max-w-2xl">
                            {voiceMeta.cleanDescription}
                        </p>
                    )}

                    {/* Clean Inline Member List */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-white/50 font-medium">
                            <span>
                                {t("squad.row.currentMembers", {
                                    count: squad.memberCount,
                                    max: squad.maxMembers,
                                })}
                            </span>
                            <span>{formatTimeAgo(squad.createdAt, t)}</span>
                        </div>

                        <div className="flex items-center flex-wrap gap-2">
                            {squad.members.map((member) => {
                                const canKickMember =
                                    isLeader &&
                                    member.role !== "leader" &&
                                    member.userId !== squad.leaderId &&
                                    member.userId !== currentUserId;
                                return (
                                    <div
                                        key={member.userId}
                                        className="inline-flex items-center gap-1.5 rounded-full bg-white/55 dark:bg-white/8 px-2.5 py-1 text-xs"
                                    >
                                        <UserAvatar
                                            src={member.avatarUrl}
                                            name={member.name}
                                            className="w-5 h-5"
                                            textClassName="text-[9px]"
                                        />
                                        {member.username ? (
                                            <button
                                                type="button"
                                                onClick={() => onOpenProfile(member.username)}
                                                className="font-semibold text-slate-900 hover:text-primary dark:text-white/90 dark:hover:text-sky-300 transition-colors cursor-pointer"
                                            >
                                                {member.name}
                                            </button>
                                        ) : (
                                            <span className="font-semibold text-slate-700 dark:text-white/75">
                                                {member.name}
                                            </span>
                                        )}
                                        {member.role === "leader" && (
                                            <Crown className="size-3 text-amber-600 dark:text-amber-400" weight="fill" />
                                        )}
                                        {canKickMember && (
                                            <SquadKickControl
                                                memberName={member.name}
                                                isBusy={isBusy}
                                                onConfirmKick={() => onKick(squad.id, member.userId)}
                                                kickLabel={t("squad.row.kickButton")}
                                                confirmLabel={t("squad.row.kickConfirm")}
                                                cancelLabel={t("squad.row.cancel")}
                                                kickTitle={t("squad.row.kickTitle")}
                                                kickAria={t("squad.row.kickAria", { name: member.name })}
                                            />
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Flat Secondary Actions */}
                    {((!isLeader && currentUserId) || isLeader) && (
                        <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                            {!isLeader && currentUserId ? (
                                <button
                                    type="button"
                                    onClick={() => onMessageLeader(squad.leaderId)}
                                    className="h-7 px-3 rounded-full bg-slate-200/75 hover:bg-slate-200 text-slate-800 dark:bg-white/10 dark:hover:bg-white/16 text-xs font-semibold dark:text-white/85 dark:hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                >
                                    <ChatCircleDots className="size-3.5 text-primary dark:text-sky-300" />
                                    <span>{t("squad.row.messageLeader")}</span>
                                </button>
                            ) : (
                                <span />
                            )}

                            {isLeader && (
                                <div className="flex items-center gap-2 ml-auto">
                                    <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => onToggleStatus(squad)}
                                        className="h-7 px-3 rounded-full bg-slate-200/75 hover:bg-slate-200 text-slate-800 dark:bg-white/10 dark:hover:bg-white/16 text-xs font-semibold dark:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                                    >
                                        {squad.status === "closed" ? (
                                            <>
                                                <LockKeyOpen className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                                <span>{t("squad.row.reopenLobby")}</span>
                                            </>
                                        ) : (
                                            <>
                                                <LockKey className="size-3.5 text-amber-600 dark:text-amber-400" />
                                                <span>{t("squad.row.closeLobby")}</span>
                                            </>
                                        )}
                                    </button>

                                    <SquadDeleteControl
                                        isBusy={isBusy}
                                        onDelete={() => onDelete(squad.id)}
                                        confirmLabel={t("squad.row.confirmDelete")}
                                        cancelLabel={t("squad.row.cancel")}
                                        deleteLabel={t("squad.row.deleteLobby")}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </article>
    );
};

export const SquadLobbyRow = React.memo(SquadLobbyRowComponent);
