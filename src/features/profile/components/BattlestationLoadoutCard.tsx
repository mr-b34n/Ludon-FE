import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { Check, Copy, Monitor, Plus, Tag, Trash } from "@phosphor-icons/react";
import { toast } from "@/shared/store/useToastStore";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import type { GearGroupId } from "../types";
import { getGearCategories } from "../constants";
import {
    copyTextToClipboard,
    findGearDuplicateKey,
    formatGearLoadoutText,
    groupGearEntries,
    MAX_GEAR_ITEMS,
    MAX_GEAR_KEY_LENGTH,
    MAX_GEAR_VALUE_LENGTH,
} from "../utils/profileHelpers";

interface BattlestationLoadoutCardProps {
    ownerName?: string;
    gearData: Record<string, string>;
    isCustomizeMode: boolean;
    cardHiddenClass: string;
    visibilityToggle: ReactNode;
    t: TranslateFn;
    onGearChange: (key: string, value: string) => void;
    onGearRemove: (key: string) => void;
}

export const BattlestationLoadoutCard = ({
    ownerName,
    gearData,
    isCustomizeMode,
    cardHiddenClass,
    visibilityToggle,
    t,
    onGearChange,
    onGearRemove,
}: BattlestationLoadoutCardProps) => {
    const [copied, setCopied] = useState(false);
    const [customKey, setCustomKey] = useState("");
    const [customValue, setCustomValue] = useState("");
    const [customError, setCustomError] = useState<string | null>(null);
    const [pendingFocusKey, setPendingFocusKey] = useState<string | null>(null);

    const copyTimerRef = useRef<number | null>(null);
    const customKeyInputRef = useRef<HTMLInputElement | null>(null);
    const customValueInputRef = useRef<HTMLInputElement | null>(null);
    const rowInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

    const gearCategories = useMemo(() => getGearCategories(t), [t]);
    const presetByLowerKey = useMemo(() => {
        const map = new Map<string, (typeof gearCategories)[number]>();
        for (const cat of gearCategories) {
            map.set(cat.value.trim().toLowerCase(), cat);
        }
        return map;
    }, [gearCategories]);

    const groupedGear = useMemo(
        () => groupGearEntries(gearData, gearCategories),
        [gearData, gearCategories],
    );

    const activeEntries = useMemo(() => Object.entries(gearData), [gearData]);
    const isAtLimit = activeEntries.length >= MAX_GEAR_ITEMS;

    const coreEntries = useMemo(
        () => groupedGear.find((g) => g.id === "core")?.entries ?? [],
        [groupedGear],
    );
    const listEntries = useMemo(
        () => groupedGear.filter((g) => g.id !== "core").flatMap((g) => g.entries),
        [groupedGear],
    );
    const corePairCount = coreEntries.length % 2 === 1 ? coreEntries.length - 1 : coreEntries.length;
    const coreRows = useMemo(() => {
        const rows: typeof coreEntries[] = [];
        for (let i = 0; i < corePairCount; i += 2) {
            rows.push([coreEntries[i], coreEntries[i + 1]]);
        }
        return rows;
    }, [coreEntries, corePairCount]);
    const coreTrailingEntry = coreEntries.length % 2 === 1 ? coreEntries[coreEntries.length - 1] : null;

    const availablePresets = useMemo(
        () => gearCategories.filter((cat) => !findGearDuplicateKey(gearData, cat.value)),
        [gearCategories, gearData],
    );

    const groupTitles: Record<GearGroupId, string> = useMemo(
        () => ({
            core: t("profile.gearGroupCore", { defaultValue: "Phần cứng" }),
            peripherals: t("profile.gearGroupPeripherals", { defaultValue: "Thiết bị & Âm thanh" }),
            other: t("profile.gearGroupOther", { defaultValue: "Thiết lập & Khác" }),
        }),
        [t],
    );

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (!pendingFocusKey) return;
        const target = rowInputRefs.current[pendingFocusKey];
        if (target) {
            target.focus();
            setPendingFocusKey(null);
        }
    }, [pendingFocusKey, activeEntries]);

    const handleCopyLoadout = async () => {
        const titleName = ownerName?.trim() || t("profile.battlestationLoadoutTitle", { defaultValue: "Battlestation Loadout" });
        const header = `${titleName} — ${t("profile.battlestationLoadoutTitle", { defaultValue: "Battlestation Loadout" })}`;
        const formatted = formatGearLoadoutText(groupedGear, groupTitles, header);
        if (!formatted) return;

        const ok = await copyTextToClipboard(formatted);
        if (ok) {
            setCopied(true);
            toast.success(t("profile.gearCopied", { defaultValue: "Đã sao chép cấu hình góc máy" }));
            if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
            copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
        } else {
            toast.error(t("profile.gearCopyFailed", { defaultValue: "Không thể sao chép cấu hình" }));
        }
    };

    const handlePickPreset = (presetKey: string) => {
        if (isAtLimit) {
            setCustomError(
                t("profile.gearLimitReached", {
                    max: MAX_GEAR_ITEMS,
                    defaultValue: `Đã đạt tối đa ${MAX_GEAR_ITEMS} mục thiết bị.`,
                }),
            );
            return;
        }
        setCustomError(null);
        onGearChange(presetKey, "");
        setPendingFocusKey(presetKey);
    };

    const handleAddCustom = () => {
        if (isAtLimit) {
            setCustomError(
                t("profile.gearLimitReached", {
                    max: MAX_GEAR_ITEMS,
                    defaultValue: `Đã đạt tối đa ${MAX_GEAR_ITEMS} mục thiết bị.`,
                }),
            );
            return;
        }

        const trimmedKey = customKey.trim();
        const trimmedVal = customValue.trim();

        if (!trimmedKey) {
            customKeyInputRef.current?.focus();
            return;
        }
        if (!trimmedVal) {
            customValueInputRef.current?.focus();
            return;
        }

        const duplicate = findGearDuplicateKey(gearData, trimmedKey);
        if (duplicate) {
            setCustomError(
                t("profile.gearDuplicateKey", {
                    item: duplicate,
                    defaultValue: `Mục "${duplicate}" đã có trong danh sách.`,
                }),
            );
            return;
        }

        onGearChange(trimmedKey, trimmedVal);
        setCustomKey("");
        setCustomValue("");
        setCustomError(null);
    };

    return (
        <div className={`bg-surface rounded-2xl p-5 flex flex-col gap-3 transition-all ${cardHiddenClass}`}>
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                    <AppIcon icon={Monitor} className="text-primary text-sm shrink-0" />
                    <h2 className="text-sm font-bold text-text truncate">
                        {t("profile.battlestationLoadoutTitle", { defaultValue: "Cấu hình góc máy" })}
                    </h2>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {isCustomizeMode ? (
                        <>
                            <span className="text-[11px] font-semibold tabular-nums text-text-muted bg-surface-inner px-2 py-0.5 rounded-md">
                                {t("profile.gearCountLabel", {
                                    count: activeEntries.length,
                                    max: MAX_GEAR_ITEMS,
                                    defaultValue: `${activeEntries.length}/${MAX_GEAR_ITEMS}`,
                                })}
                            </span>
                            {visibilityToggle}
                        </>
                    ) : (
                        groupedGear.length > 0 && (
                            <button
                                type="button"
                                onClick={handleCopyLoadout}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                    copied
                                        ? "bg-success-500/12 text-success-500"
                                        : "bg-surface-inner text-text-muted hover:text-primary hover:bg-surface-hover"
                                }`}
                                aria-label={t("profile.gearCopyLoadout", { defaultValue: "Sao chép cấu hình" })}
                                title={t("profile.gearCopyLoadout", { defaultValue: "Sao chép cấu hình" })}
                            >
                                <AppIcon icon={copied ? Check : Copy} className="text-xs" />
                            </button>
                        )
                    )}
                </div>
            </div>

            {isCustomizeMode ? (
                <div className="flex flex-col gap-3">
                    {activeEntries.length === 0 ? (
                        <div className="py-4 px-3 rounded-xl border border-dashed border-border bg-surface-inner/40 text-text-muted text-xs text-center">
                            {t("profile.gearEditEmptyHint", {
                                defaultValue: "Chọn mục gợi ý bên dưới hoặc tự thêm thông số góc máy của bạn.",
                            })}
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {activeEntries.map(([key, val]) => {
                                const preset = presetByLowerKey.get(key.toLowerCase());
                                const icon = preset?.icon ?? Tag;
                                const color = preset?.color ?? "text-primary";
                                const displayLabel = preset?.label ?? key;

                                return (
                                    <div key={key} className="flex flex-col gap-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <label className="text-[11px] font-semibold text-text-muted flex items-center gap-1.5 min-w-0">
                                                <AppIcon icon={icon} className={`${color} text-xs shrink-0`} />
                                                <span className="truncate" title={displayLabel}>
                                                    {displayLabel}
                                                </span>
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCustomError(null);
                                                    onGearRemove(key);
                                                }}
                                                className="w-6 h-6 rounded-md flex items-center justify-center text-text-muted hover:text-danger-400 hover:bg-surface-hover transition-colors cursor-pointer shrink-0"
                                                aria-label={t("profile.gearRemoveItem", {
                                                    item: key,
                                                    defaultValue: `Xóa ${key}`,
                                                })}
                                                title={t("profile.gearRemoveItem", {
                                                    item: key,
                                                    defaultValue: `Xóa ${key}`,
                                                })}
                                            >
                                                <AppIcon icon={Trash} className="text-xs" />
                                            </button>
                                        </div>
                                        <input
                                            ref={(el) => {
                                                rowInputRefs.current[key] = el;
                                            }}
                                            type="text"
                                            maxLength={MAX_GEAR_VALUE_LENGTH}
                                            value={val}
                                            onChange={(e) => onGearChange(key, e.target.value)}
                                            placeholder={t("profile.battlestationPlaceholder", {
                                                item: preset?.value ?? key,
                                                defaultValue: `Nhập ${preset?.value ?? key}...`,
                                            })}
                                            className="w-full bg-surface-inner rounded-xl px-3 py-2 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                                        />
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Quick-add preset chips */}
                    {availablePresets.length > 0 && (
                        <div className="flex flex-col gap-1.5 pt-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                                {t("profile.gearAddPresetLabel", { defaultValue: "Thêm nhanh" })}
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                                {availablePresets.map((cat) => (
                                    <button
                                        key={cat.value}
                                        type="button"
                                        disabled={isAtLimit}
                                        onClick={() => handlePickPreset(cat.value)}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-inner hover:bg-surface-hover text-[11px] font-semibold text-text-muted hover:text-text disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                                    >
                                        <AppIcon icon={Plus} className="text-[10px] text-primary" />
                                        <AppIcon icon={cat.icon} className={`${cat.color} text-[11px]`} />
                                        <span>{cat.value}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Custom label + value adder */}
                    <div className="rounded-xl bg-surface-inner/70 p-2.5 flex flex-col gap-2">
                        <div className="flex gap-1.5">
                            <input
                                ref={customKeyInputRef}
                                type="text"
                                maxLength={MAX_GEAR_KEY_LENGTH}
                                value={customKey}
                                onChange={(e) => {
                                    setCustomKey(e.target.value);
                                    if (customError) setCustomError(null);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        if (customValue.trim()) {
                                            handleAddCustom();
                                        } else {
                                            customValueInputRef.current?.focus();
                                        }
                                    }
                                }}
                                placeholder={t("profile.gearCustomKeyPlaceholder", {
                                    defaultValue: "Tên mục (VD: Case, DPI...)",
                                })}
                                className="flex-1 min-w-0 bg-surface rounded-lg px-2.5 py-1.5 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40"
                            />
                        </div>
                        <div className="flex gap-1.5">
                            <input
                                ref={customValueInputRef}
                                type="text"
                                maxLength={MAX_GEAR_VALUE_LENGTH}
                                value={customValue}
                                onChange={(e) => {
                                    setCustomValue(e.target.value);
                                    if (customError) setCustomError(null);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleAddCustom();
                                    }
                                }}
                                placeholder={t("profile.gearCustomValuePlaceholder", {
                                    defaultValue: "Thông số (VD: 800 DPI / 0.35)",
                                })}
                                className="flex-1 min-w-0 bg-surface rounded-lg px-2.5 py-1.5 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40"
                            />
                            <button
                                type="button"
                                disabled={isAtLimit || !customKey.trim() || !customValue.trim()}
                                onClick={handleAddCustom}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary/90 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                            >
                                <AppIcon icon={Plus} className="text-xs" />
                                <span>{t("profile.gearAddButton", { defaultValue: "Thêm" })}</span>
                            </button>
                        </div>
                        {customError && (
                            <p className="text-[11px] font-medium text-danger-400">{customError}</p>
                        )}
                    </div>
                </div>
            ) : groupedGear.length === 0 ? (
                <div className="py-5 px-3 rounded-xl bg-surface-inner text-text-muted text-xs text-center">
                    {t("profile.battlestationEmpty", { defaultValue: "Chưa có thông tin thiết bị." })}
                </div>
            ) : (
                <div className="flex flex-col gap-2.5">
                    {coreEntries.length > 0 && (
                        <div className="rounded-xl bg-surface-inner border border-border-subtle divide-y divide-divider-primary overflow-hidden">
                            {coreRows.map((pair) => (
                                <div
                                    key={`${pair[0].key}-${pair[1].key}`}
                                    className="grid grid-cols-2 divide-x divide-divider-primary"
                                >
                                    {pair.map((entry) => (
                                        <div key={entry.key} className="px-3 py-2 flex flex-col gap-0.5 min-w-0">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <AppIcon icon={entry.icon} className={`${entry.color} text-xs shrink-0`} />
                                                <span className="text-[11px] font-semibold text-text-muted truncate">
                                                    {entry.shortLabel}
                                                </span>
                                            </div>
                                            <p className="text-xs font-semibold text-text leading-snug break-words">
                                                {entry.value}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            ))}

                            {coreTrailingEntry && (
                                <div className="px-3 py-2 flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-1.5 shrink-0 text-text-muted pt-[1px]">
                                        <AppIcon
                                            icon={coreTrailingEntry.icon}
                                            className={`${coreTrailingEntry.color} text-xs shrink-0`}
                                        />
                                        <span className="text-[11px] font-semibold">
                                            {coreTrailingEntry.shortLabel}
                                        </span>
                                    </div>
                                    <p className="text-xs font-semibold text-text text-right leading-snug break-words min-w-0 flex-1">
                                        {coreTrailingEntry.value}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}

                    {listEntries.length > 0 && (
                        <div className="flex flex-col divide-y divide-divider-secondary">
                            {listEntries.map((entry) => (
                                <div
                                    key={entry.key}
                                    className="py-2 first:pt-0.5 last:pb-0 flex items-start justify-between gap-3"
                                >
                                    <div className="flex items-center gap-2 w-[112px] shrink-0 text-text-muted pt-[1px]">
                                        <AppIcon icon={entry.icon} className={`${entry.color} text-xs shrink-0`} />
                                        <span className="text-[11px] font-semibold leading-snug break-words">
                                            {entry.shortLabel}
                                        </span>
                                    </div>
                                    <p className="text-xs font-semibold text-text text-right leading-snug break-words min-w-0 flex-1">
                                        {entry.value}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
