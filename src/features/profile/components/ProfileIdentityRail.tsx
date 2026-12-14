import { AppIcon } from "@/shared/components/ui/Icon";
import { Spinner } from "@/shared/components/ui";
import { User, Monitor, Eye, EyeSlash, Check, X } from "@phosphor-icons/react";
import type { ProfileIdentity } from "../types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import { getGearCategories } from "../constants";
import { BioEditor, BioRenderer, isBioEmpty, parseBio } from "../bio";
import { MAX_BIO_CHAR_LIMIT } from "../bio/constants";

function extractPlainBioText(rawBio?: string | null): string {
    if (!rawBio || typeof rawBio !== "string") return "";
    const trimmed = rawBio.trim();
    if (!trimmed) return "";
    if (!trimmed.startsWith("{")) return rawBio;
    const doc = parseBio(rawBio);
    return doc.blocks.map((block) => block.spans.map((span) => span.text).join("")).join("\n");
}

interface ProfileIdentityRailProps {
    identity: ProfileIdentity;
    gearData: Record<string, string>;
    isOwnProfile: boolean;
    isCustomizeMode: boolean;
    enableRichBio?: boolean;
    enableGear?: boolean;
    isSavingEdit?: boolean;
    isSaveDisabled?: boolean;
    onSaveEdit?: () => void;
    onDiscardEdit?: () => void;
    hiddenSections: Record<string, boolean>;
    onToggleHideSection: (sectionId: string) => void;
    onGearChange: (key: string, value: string) => void;
    onIdentityChange: (next: Partial<ProfileIdentity>) => void;
    t: TranslateFn;
}

export const ProfileIdentityRail = ({
    identity,
    gearData,
    isOwnProfile,
    isCustomizeMode,
    enableRichBio = true,
    enableGear = true,
    isSavingEdit = false,
    isSaveDisabled = false,
    onSaveEdit,
    onDiscardEdit,
    hiddenSections,
    onToggleHideSection,
    onGearChange,
    onIdentityChange,
    t,
}: ProfileIdentityRailProps) => {
    const gearCategories = getGearCategories(t);
    const filledGear = gearCategories.filter((cat) => gearData[cat.value]?.trim());

    const isSectionHidden = (sectionId: string) => Boolean(hiddenSections[sectionId]);
    const isSectionVisible = (sectionId: string) => isCustomizeMode || !isSectionHidden(sectionId);

    const cardHiddenClass = (sectionId: string) =>
        isCustomizeMode && isSectionHidden(sectionId)
            ? "opacity-55 ring-1 ring-dashed ring-accent-400/60"
            : "";

    const renderVisibilityToggle = (sectionId: string) => {
        if (!isCustomizeMode) return null;
        const hidden = isSectionHidden(sectionId);
        return (
            <button
                type="button"
                onClick={() => onToggleHideSection(sectionId)}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                    hidden
                        ? "bg-accent-500/12 text-accent-400 hover:bg-accent-500/20"
                        : "bg-surface-inner text-text-muted hover:text-primary hover:bg-surface-hover"
                }`}
                title={
                    hidden
                        ? t("profile.toggleHidden", { defaultValue: "Đã ẩn (Nhấn để hiện)" })
                        : t("profile.toggleVisible", { defaultValue: "Đang hiện (Nhấn để ẩn)" })
                }
            >
                <AppIcon icon={hidden ? EyeSlash : Eye} className="text-xs" />
            </button>
        );
    };

    const parsedBioDoc = parseBio(identity.bio);
    const isBioBlank = isBioEmpty(parsedBioDoc);
    const plainBioText = extractPlainBioText(identity.bio);
    const showBio = isSectionVisible("playerIdentity");
    const showGear =
        enableGear &&
        isSectionVisible("connectedAccounts") &&
        (filledGear.length > 0 || isCustomizeMode || isOwnProfile);

    return (
        <aside className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4 lg:sticky lg:top-3">
            {/* Bio Card */}
            {showBio && (
                <div className={`bg-surface rounded-2xl p-5 flex flex-col gap-3 transition-all ${cardHiddenClass("playerIdentity")}`}>
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <AppIcon icon={User} className="text-primary text-sm" />
                            <h2 className="text-sm font-bold text-text">
                                {t("profile.playerIdentityTitle", { defaultValue: "Giới thiệu" })}
                            </h2>
                        </div>
                        {renderVisibilityToggle("playerIdentity")}
                    </div>

                    {enableRichBio ? (
                        isCustomizeMode ? (
                            <BioEditor
                                value={identity.bio}
                                onChange={(serialized) => onIdentityChange({ bio: serialized })}
                            />
                        ) : isBioBlank ? (
                            <div className="py-4 px-3 rounded-xl bg-surface-inner flex flex-col items-center justify-center text-center gap-1">
                                <p className="text-xs text-text-muted">
                                    {t("profile.empty.bioDetail")}
                                </p>
                                {isOwnProfile && (
                                    <p className="text-[11px] text-text-faint">
                                        {t("profile.empty.bioEditPrompt")}
                                    </p>
                                )}
                            </div>
                        ) : (
                            <BioRenderer bio={identity.bio} />
                        )
                    ) : isCustomizeMode ? (
                        <div className="flex flex-col gap-1.5">
                            <textarea
                                rows={4}
                                maxLength={MAX_BIO_CHAR_LIMIT}
                                value={plainBioText}
                                onChange={(e) => onIdentityChange({ bio: e.target.value })}
                                placeholder={t("profile.empty.bioEditPrompt", {
                                    defaultValue: "Viết vài dòng giới thiệu về bạn và tựa game yêu thích...",
                                })}
                                className="w-full rounded-xl bg-surface-inner border border-border/60 focus:border-primary focus:outline-none px-3 py-2.5 text-xs text-text placeholder:text-text-faint resize-none leading-relaxed transition-colors"
                            />
                            <div className="flex items-center justify-end text-[11px] text-text-faint tabular-nums">
                                <span className={plainBioText.length > MAX_BIO_CHAR_LIMIT ? "text-accent-400 font-semibold" : ""}>
                                    {plainBioText.length}/{MAX_BIO_CHAR_LIMIT}
                                </span>
                            </div>
                        </div>
                    ) : isBioBlank ? (
                        <div className="py-4 px-3 rounded-xl bg-surface-inner flex flex-col items-center justify-center text-center gap-1">
                            <p className="text-xs text-text-muted">
                                {t("profile.empty.bioDetail")}
                            </p>
                            {isOwnProfile && (
                                <p className="text-[11px] text-text-faint">
                                    {t("profile.empty.bioEditPrompt")}
                                </p>
                            )}
                        </div>
                    ) : (
                        <p className="text-xs text-text-muted leading-relaxed whitespace-pre-line break-words">
                            {plainBioText}
                        </p>
                    )}
                </div>
            )}

            {/* Battlestation Gear Card */}
            {showGear && (
                <div className={`bg-surface rounded-2xl p-5 flex flex-col gap-3 transition-all ${cardHiddenClass("connectedAccounts")}`}>
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <AppIcon icon={Monitor} className="text-primary text-sm" />
                            <h2 className="text-sm font-bold text-text">
                                {t("profile.battlestationLoadoutTitle", { defaultValue: "Góc máy & Thiết bị" })}
                            </h2>
                        </div>
                        {renderVisibilityToggle("connectedAccounts")}
                    </div>

                    {isCustomizeMode ? (
                        <div className="flex flex-col gap-2.5">
                            {gearCategories.map((cat) => (
                                <div key={cat.value} className="flex flex-col gap-1">
                                    <label className="text-[11px] font-semibold text-text-muted flex items-center gap-1.5">
                                        <AppIcon icon={cat.icon} className={`${cat.color} text-xs`} />
                                        <span>{cat.label}</span>
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={200}
                                        value={gearData[cat.value] || ""}
                                        onChange={(e) => onGearChange(cat.value, e.target.value)}
                                        placeholder={t("profile.battlestationPlaceholder", {
                                            item: cat.value,
                                            defaultValue: `Nhập ${cat.value}...`,
                                        })}
                                        className="w-full bg-surface-inner rounded-xl px-3 py-2 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                                    />
                                </div>
                            ))}
                        </div>
                    ) : filledGear.length === 0 ? (
                        <div className="py-5 px-3 rounded-xl bg-surface-inner text-text-muted text-xs text-center">
                            {t("profile.battlestationEmpty", { defaultValue: "Chưa có thông tin thiết bị." })}
                        </div>
                    ) : (
                        <div className="flex flex-col gap-1.5">
                            {filledGear.map((cat) => (
                                <div
                                    key={cat.value}
                                    className="px-3 py-2 rounded-xl bg-surface-inner flex items-center justify-between gap-3 text-xs"
                                >
                                    <div className="flex items-center gap-2 shrink-0 text-text-muted">
                                        <AppIcon icon={cat.icon} className={`${cat.color} text-xs w-4`} />
                                        <span className="font-semibold">{cat.value}</span>
                                    </div>
                                    <span className="font-semibold text-text truncate text-right" title={gearData[cat.value]}>
                                        {gearData[cat.value]}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Quick Save / Cancel Bar inside Sticky Rail while Editing */}
            {isCustomizeMode && (onSaveEdit || onDiscardEdit) && (
                <div className="bg-surface rounded-2xl p-3 flex items-center justify-end gap-2 shadow-md">
                    {onDiscardEdit && (
                        <button
                            type="button"
                            disabled={isSavingEdit}
                            onClick={onDiscardEdit}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-surface-inner hover:bg-surface-hover disabled:opacity-50 text-text-muted hover:text-text text-xs font-semibold transition-colors cursor-pointer"
                        >
                            <X weight="bold" className="size-3.5" />
                            <span>{t("profile.cancel", { defaultValue: "Hủy" })}</span>
                        </button>
                    )}
                    {onSaveEdit && (
                        <button
                            type="button"
                            disabled={isSaveDisabled || isSavingEdit}
                            onClick={() => {
                                if (!isSaveDisabled && !isSavingEdit) onSaveEdit();
                            }}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                            {isSavingEdit ? <Spinner size={14} /> : <Check weight="bold" className="size-3.5" />}
                            <span>{t("profile.saveChanges", { defaultValue: "Lưu thay đổi" })}</span>
                        </button>
                    )}
                </div>
            )}
        </aside>
    );
};
