import React from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Plus as faPlus, Trash as faTrash, Warning as faTriangleExclamation } from "@phosphor-icons/react";
import { Switch } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";

export interface PollBuilderSectionProps {
    options: string[];
    onOptionsChange: (options: string[]) => void;
    allowMultiple: boolean;
    onAllowMultipleChange: (value: boolean) => void;
    durationHours: number | null;
    onDurationHoursChange: (hours: number | null) => void;
    error?: string | null;
}

const DURATION_OPTIONS: Array<{ value: number | null; labelKey: string; defaultLabel: string }> = [
    { value: 24, labelKey: "feed.poll.duration1Day", defaultLabel: "1 day" },
    { value: 72, labelKey: "feed.poll.duration3Days", defaultLabel: "3 days" },
    { value: 168, labelKey: "feed.poll.duration7Days", defaultLabel: "7 days" },
    { value: null, labelKey: "feed.poll.durationNone", defaultLabel: "No limit" },
];

export const PollBuilderSection: React.FC<PollBuilderSectionProps> = ({
    options,
    onOptionsChange,
    allowMultiple,
    onAllowMultipleChange,
    durationHours,
    onDurationHoursChange,
    error,
}) => {
    const { t } = useTranslation();

    const handleOptionChange = (index: number, value: string) => {
        const next = [...options];
        next[index] = value;
        onOptionsChange(next);
    };

    const handleAddOption = () => {
        if (options.length >= 6) return;
        onOptionsChange([...options, ""]);
    };

    const handleRemoveOption = (index: number) => {
        if (options.length <= 2) return;
        onOptionsChange(options.filter((_, idx) => idx !== index));
    };

    return (
        <div className="rounded-xl border border-border/80 bg-surface-hover/25 p-3.5 sm:p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text">
                    {t("feed.poll.optionsLabel", { defaultValue: "Poll options" })}
                </span>
                <span className="text-[11px] text-text-faint tabular-nums">
                    {options.length}/6
                </span>
            </div>

            <div className="flex flex-col gap-2">
                {options.map((opt, idx) => {
                    const placeholder = t("feed.poll.optionPlaceholder", {
                        index: idx + 1,
                        defaultValue: `Option ${idx + 1}`,
                    });
                    return (
                        <div key={idx} className="flex items-center gap-2">
                            <div className="relative flex-1">
                                <input
                                    type="text"
                                    value={opt}
                                    maxLength={100}
                                    aria-label={placeholder}
                                    onChange={(e) => handleOptionChange(idx, e.target.value)}
                                    placeholder={placeholder}
                                    className={`w-full h-9 pl-3 ${opt.length >= 80 ? "pr-14" : "pr-3"} rounded-lg bg-surface border border-border/80 text-xs sm:text-sm text-text placeholder:text-text-faint/60 focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/40 transition-colors`}
                                />
                                {opt.length >= 80 && (
                                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-text-faint tabular-nums pointer-events-none">
                                        {opt.length}/100
                                    </span>
                                )}
                            </div>
                            {options.length > 2 && (
                                <button
                                    type="button"
                                    onClick={() => handleRemoveOption(idx)}
                                    className="w-9 h-9 rounded-lg flex items-center justify-center text-text-faint hover:text-rose-600 dark:hover:text-rose-400 hover:bg-surface-hover transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                                    title={t("feed.poll.removeOption", { defaultValue: "Remove option" })}
                                    aria-label={t("feed.poll.removeOption", { defaultValue: "Remove option" })}
                                >
                                    <FontAwesomeIcon icon={faTrash} className="text-xs" />
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {error && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5">
                    <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                    <span>{error}</span>
                </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-border/50">
                <button
                    type="button"
                    onClick={handleAddOption}
                    disabled={options.length >= 6}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-hover disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    <FontAwesomeIcon icon={faPlus} className="text-xs" />
                    <span>{t("feed.poll.addOption", { defaultValue: "Add option" })}</span>
                </button>

                <div className="flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-2 text-xs text-text-muted cursor-pointer select-none">
                        <span>{t("feed.poll.allowMultiple", { defaultValue: "Multiple choice" })}</span>
                        <Switch
                            size="xs"
                            checked={allowMultiple}
                            onCheckedChange={onAllowMultipleChange}
                            aria-label={t("feed.poll.allowMultiple", { defaultValue: "Multiple choice" })}
                        />
                    </label>

                    <div className="flex items-center gap-1.5 text-xs text-text-muted">
                        <span>{t("feed.poll.durationLabel", { defaultValue: "Duration:" })}</span>
                        <select
                            value={durationHours === null ? "null" : String(durationHours)}
                            onChange={(e) => {
                                const val = e.target.value;
                                onDurationHoursChange(val === "null" ? null : Number(val));
                            }}
                            aria-label={t("feed.poll.durationLabel", { defaultValue: "Poll duration" })}
                            className="h-7 px-2 rounded-lg bg-surface border border-border/80 text-xs text-text focus:outline-none focus:border-primary/60 cursor-pointer"
                        >
                            {DURATION_OPTIONS.map((opt) => (
                                <option key={String(opt.value)} value={opt.value === null ? "null" : String(opt.value)}>
                                    {t(opt.labelKey, { defaultValue: opt.defaultLabel })}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>
        </div>
    );
};
