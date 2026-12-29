import React from "react";
import { X, Globe, Microphone, DiscordLogo } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import type {
    ParsedSquadVoiceMeta,
    SlotTelemetry,
    SquadGameVisual,
} from "../utils/squadHelpers";

export interface SquadLobbyPreviewProps {
    title: string;
    onTitleChange: (value: string) => void;
    onClose?: () => void;
    titleInputRef: React.RefObject<HTMLInputElement | null>;
    resolvedGameName: string;
    region: string;
    previewVisual: SquadGameVisual;
    previewVoice: ParsedSquadVoiceMeta;
    previewSlots: SlotTelemetry;
}

export const SquadLobbyPreview: React.FC<SquadLobbyPreviewProps> = ({
    title,
    onTitleChange,
    onClose,
    titleInputRef,
    resolvedGameName,
    region,
    previewVisual,
    previewVoice,
    previewSlots,
}) => {
    const { t } = useTranslation();

    return (
        <div className="relative px-5 pt-4 pb-4 overflow-hidden shrink-0">
            <div
                className={cn(
                    "absolute inset-0 bg-gradient-to-r transition-colors duration-300",
                    previewVisual.gradientClass
                )}
                aria-hidden="true"
            >
                <div className={cn("absolute inset-0 bg-gradient-to-br", previewVisual.glowClass)} />
            </div>

            <div className="relative z-10 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                        <label htmlFor="squad-title" id="create-squad-heading" className="sr-only">
                            {t("squad.createModal.titleLabel")}
                        </label>
                        <input
                            ref={titleInputRef}
                            id="squad-title"
                            type="text"
                            required
                            minLength={4}
                            maxLength={160}
                            value={title}
                            onChange={(e) => onTitleChange(e.target.value)}
                            placeholder={t("squad.createModal.titlePlaceholder")}
                            className="w-full bg-surface/65 hover:bg-surface/85 focus:bg-surface dark:bg-white/8 dark:hover:bg-white/12 dark:focus:bg-white/14 rounded-xl px-3 py-2 text-sm sm:text-base font-extrabold text-text placeholder:text-text-faint outline-none focus:ring-2 focus:ring-primary/70 transition-colors"
                        />
                    </div>

                    {onClose && (
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t("squad.createModal.closeAria")}
                            className="size-9 rounded-full bg-text/10 hover:bg-text/15 text-text-muted hover:text-text dark:bg-black/35 dark:hover:bg-black/55 backdrop-blur-sm flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                            <X weight="bold" className="size-4" />
                        </button>
                    )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-0.5">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0 text-[11px] font-semibold">
                        {resolvedGameName ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface/75 text-text dark:bg-white/16 backdrop-blur-xs dark:text-sky-200 font-bold max-w-[190px]">
                                <span
                                    className={cn(
                                        "size-1.5 rounded-full shrink-0",
                                        previewVisual.accentClass
                                    )}
                                />
                                <span className="truncate">{resolvedGameName}</span>
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-text/[0.08] text-text-muted dark:bg-white/10 font-medium">
                                {t("squad.createModal.noGameSelected")}
                            </span>
                        )}

                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface/70 text-text dark:bg-white/12">
                            <Globe className="size-3 text-sky-700 dark:text-sky-300" />
                            <span>{region}</span>
                        </span>

                        {previewVoice.label && (
                            <span
                                className={cn(
                                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full backdrop-blur-xs",
                                    previewVoice.channel === "discord"
                                        ? "bg-indigo-600/12 text-indigo-800 dark:bg-indigo-400/25 dark:text-indigo-200"
                                        : "bg-emerald-600/12 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-300"
                                )}
                            >
                                {previewVoice.channel === "discord" ? (
                                    <DiscordLogo className="size-3" weight="fill" />
                                ) : (
                                    <Microphone className="size-3" weight="fill" />
                                )}
                                <span>{previewVoice.label}</span>
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {previewSlots.mode === "pips" ? (
                            <div className="flex items-center gap-1" aria-hidden="true">
                                {Array.from({ length: previewSlots.total }).map((_, idx) => (
                                    <span
                                        key={idx}
                                        className={cn(
                                            "w-1.5 h-3.5 rounded-full transition-colors",
                                            idx === 0 ? "bg-primary" : "bg-text/20 dark:bg-white/22"
                                        )}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div
                                className="w-12 h-1.5 rounded-full bg-text/20 dark:bg-white/18 overflow-hidden"
                                aria-hidden="true"
                            >
                                <div
                                    className="h-full rounded-full bg-primary"
                                    style={{ width: `${previewSlots.fillPercent}%` }}
                                />
                            </div>
                        )}
                        <span className="text-xs font-extrabold text-text tabular-nums">
                            1/{previewSlots.total}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
};
