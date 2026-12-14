import React, { useEffect, useRef, useState } from "react";
import {
    DiscordLogo,
    LockKey,
    Copy,
    Check,
    ArrowSquareOut,
    PencilSimple,
    Hash,
} from "@phosphor-icons/react";
import type { SquadDto, UpdateSquadAccessDto } from "@/shared/api/types";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { cn } from "@/shared/utils/cn";
import {
    isValidDiscordInviteInput,
    normalizeDiscordInviteUrl,
} from "../utils/squadHelpers";

export interface SquadAccessPanelProps {
    squad: SquadDto;
    isLeader?: boolean;
    isBusy: boolean;
    onUpdateAccess: (squadId: string, data: UpdateSquadAccessDto) => Promise<void>;
}

async function copyToClipboardWithFallback(value: string): Promise<boolean> {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(value);
            return true;
        } catch {
            // Fall through to legacy execCommand copy
        }
    }
    if (typeof document === "undefined") return false;
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    try {
        return document.execCommand("copy");
    } catch {
        return false;
    } finally {
        document.body.removeChild(textarea);
    }
}

const SquadAccessPanelComponent: React.FC<SquadAccessPanelProps> = ({
    squad,
    isLeader: isLeaderProp,
    isBusy,
    onUpdateAccess,
}) => {
    const isLeader = isLeaderProp ?? squad.isLeader;
    const isJoined = squad.isJoined || isLeader;
    const { t } = useTranslation();
    const [copiedField, setCopiedField] = useState<"discord" | "code" | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [draftDiscord, setDraftDiscord] = useState(squad.discordUrl ?? "");
    const [draftCode, setDraftCode] = useState(squad.roomCode ?? "");
    const [editError, setEditError] = useState<string | null>(null);
    const copyTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current !== null) {
                window.clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    const hasLockedAccess = Boolean(squad.hasDiscordLink || squad.hasRoomCode);
    const hasVisibleAccess = Boolean(squad.discordUrl || squad.roomCode);
    const isDiscordValid = isValidDiscordInviteInput(draftDiscord);

    const copyText = (field: "discord" | "code", value: string) => {
        void copyToClipboardWithFallback(value).then((ok) => {
            if (!ok) {
                toast.error(t("squad.toasts.copyError"));
                return;
            }
            setCopiedField(field);
            if (copyTimerRef.current !== null) {
                window.clearTimeout(copyTimerRef.current);
            }
            copyTimerRef.current = window.setTimeout(() => {
                setCopiedField((prev) => (prev === field ? null : prev));
            }, 1500);
        });
    };

    const handleOpenEdit = () => {
        setDraftDiscord(squad.discordUrl ?? "");
        setDraftCode(squad.roomCode ?? "");
        setEditError(null);
        setIsEditing(true);
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isDiscordValid) return;

        const normalizedDiscord = normalizeDiscordInviteUrl(draftDiscord);
        const trimmedCode = draftCode.trim();
        setEditError(null);
        try {
            await onUpdateAccess(squad.id, {
                discordUrl: normalizedDiscord,
                roomCode: trimmedCode || null,
            });
            setIsEditing(false);
        } catch (err: unknown) {
            setEditError(
                err instanceof Error && err.message
                    ? err.message
                    : t("squad.toasts.accessUpdateError")
            );
        }
    };

    // Non-members: only see a quiet lock notice if the room actually has an invite link or code
    if (!isJoined) {
        if (!hasLockedAccess) return null;
        return (
            <div className="flex items-center gap-2 rounded-xl bg-white/60 dark:bg-white/8 px-3 py-2 text-xs text-slate-700 dark:text-white/70">
                <LockKey className="size-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
                <span>{t("squad.row.lockedAccessHint")}</span>
            </div>
        );
    }

    if (isEditing && isLeader) {
        return (
            <form onSubmit={handleSaveEdit} className="rounded-xl bg-white/65 dark:bg-white/8 p-3 space-y-2">
                {editError && (
                    <p role="alert" className="text-[11px] font-medium text-rose-600 dark:text-rose-300">
                        {editError}
                    </p>
                )}

                <div className="space-y-1">
                    <div className="relative">
                        <DiscordLogo className="size-3.5 text-indigo-600 dark:text-indigo-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            maxLength={255}
                            disabled={isBusy}
                            value={draftDiscord}
                            onChange={(e) => {
                                setDraftDiscord(e.target.value);
                                setEditError(null);
                            }}
                            placeholder={t("squad.createModal.discordPlaceholder")}
                            aria-label={t("squad.createModal.discordAria")}
                            className={cn(
                                "w-full h-8 rounded-lg bg-slate-100 dark:bg-black/35 pl-8 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/40 focus:outline-none focus:ring-1 disabled:opacity-50",
                                isDiscordValid
                                    ? "focus:ring-primary"
                                    : "ring-1 ring-rose-500 dark:ring-rose-400 focus:ring-rose-500 dark:focus:ring-rose-400"
                            )}
                        />
                    </div>
                    {!isDiscordValid && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-300">
                            {t("squad.createModal.discordInvalidError")}
                        </p>
                    )}
                </div>

                <div className="relative">
                    <Hash weight="bold" className="size-3.5 text-slate-400 dark:text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                        type="text"
                        maxLength={64}
                        disabled={isBusy}
                        value={draftCode}
                        onChange={(e) => {
                            setDraftCode(e.target.value);
                            setEditError(null);
                        }}
                        placeholder={t("squad.createModal.roomCodePlaceholder")}
                        aria-label={t("squad.createModal.roomCodeAria")}
                        className="w-full h-8 rounded-lg bg-slate-100 dark:bg-black/35 pl-8 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50"
                    />
                </div>

                <div className="flex items-center justify-end gap-1.5">
                    <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                            setEditError(null);
                            setIsEditing(false);
                        }}
                        className="h-7 px-3 rounded-full bg-slate-200/80 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:hover:bg-white/16 disabled:opacity-50 text-xs font-semibold dark:text-white/80 cursor-pointer"
                    >
                        {t("squad.row.cancel")}
                    </button>
                    <button
                        type="submit"
                        disabled={isBusy || !isDiscordValid}
                        className="h-7 px-3.5 rounded-full bg-primary hover:bg-primary-hover disabled:opacity-50 text-xs font-bold text-white cursor-pointer"
                    >
                        {t("squad.row.saveAccess")}
                    </button>
                </div>
            </form>
        );
    }

    if (!hasVisibleAccess && !isLeader) return null;

    return (
        <div className="flex items-center justify-between gap-2 flex-wrap rounded-xl bg-white/65 dark:bg-white/8 px-3 py-2">
            <div className="flex items-center gap-3 flex-wrap min-w-0">
                {squad.discordUrl && (
                    <div className="inline-flex items-center gap-1.5">
                        <a
                            href={squad.discordUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 px-3 rounded-full bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                            <DiscordLogo className="size-3.5" weight="fill" />
                            <span>{t("squad.row.openDiscord")}</span>
                            <ArrowSquareOut weight="bold" className="size-3 opacity-80" />
                        </a>
                        <button
                            type="button"
                            onClick={() => copyText("discord", squad.discordUrl!)}
                            className="h-7 px-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:hover:bg-white/16 dark:text-white/85 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                            {copiedField === "discord" ? (
                                <>
                                    <Check className="size-3 text-emerald-600 dark:text-emerald-300" weight="bold" />
                                    <span>{t("squad.row.copied")}</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="size-3" />
                                    <span>{t("squad.row.copyLink")}</span>
                                </>
                            )}
                        </button>
                    </div>
                )}

                {squad.roomCode && (
                    <div className="inline-flex items-center gap-2 text-xs">
                        <span className="text-slate-500 dark:text-white/55 font-medium">
                            {t("squad.row.roomCodeLabel")}:
                        </span>
                        <code className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/70 text-emerald-800 dark:bg-black/35 dark:border-transparent dark:text-emerald-300 font-mono font-bold tracking-wide">
                            {squad.roomCode}
                        </code>
                        <button
                            type="button"
                            onClick={() => copyText("code", squad.roomCode!)}
                            className="h-7 px-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-white/10 dark:hover:bg-white/16 dark:text-white/85 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                            {copiedField === "code" ? (
                                <>
                                    <Check className="size-3 text-emerald-600 dark:text-emerald-300" weight="bold" />
                                    <span>{t("squad.row.copied")}</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="size-3" />
                                    <span>{t("squad.row.copyCode")}</span>
                                </>
                            )}
                        </button>
                    </div>
                )}
            </div>

            {isLeader && squad.status !== "closed" && (
                <button
                    type="button"
                    onClick={handleOpenEdit}
                    className="h-7 px-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 dark:bg-white/10 dark:hover:bg-white/16 dark:text-white/80 dark:hover:text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ml-auto"
                >
                    <PencilSimple className="size-3" />
                    <span>{t("squad.row.editAccess")}</span>
                </button>
            )}
        </div>
    );
};

export const SquadAccessPanel = React.memo(SquadAccessPanelComponent);
