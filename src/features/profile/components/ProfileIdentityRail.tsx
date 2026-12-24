import { AppIcon } from "@/shared/components/ui/Icon";
import { User, Eye, EyeSlash } from "@phosphor-icons/react";
import type { ProfileIdentity } from "../types";
import type { ProfilePassportDto } from "@/shared/api/types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import { BioEditor, BioRenderer, isBioEmpty, parseBio } from "../bio";
import { MAX_BIO_CHAR_LIMIT } from "../bio/constants";
import { BattlestationLoadoutCard } from "./BattlestationLoadoutCard";
import { GamerPassportCard } from "./passport/GamerPassportCard";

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
    hiddenSections: Record<string, boolean>;
    onToggleHideSection: (sectionId: string) => void;
    onGearChange: (key: string, value: string) => void;
    onGearRemove: (key: string) => void;
    onIdentityChange: (next: Partial<ProfileIdentity>) => void;
    passport?: ProfilePassportDto | null;
    isPassportLoading?: boolean;
    isPassportError?: boolean;
    isSteamLinking?: boolean;
    isSteamRefreshing?: boolean;
    onLinkSteam?: () => void;
    onRefreshSteam?: () => void;
    t: TranslateFn;
}

export const ProfileIdentityRail = ({
    identity,
    gearData,
    isOwnProfile,
    isCustomizeMode,
    enableRichBio = true,
    enableGear = true,
    hiddenSections,
    onToggleHideSection,
    onGearChange,
    onGearRemove,
    onIdentityChange,
    passport,
    isPassportLoading,
    isPassportError,
    isSteamLinking,
    isSteamRefreshing,
    onLinkSteam,
    onRefreshSteam,
    t,
}: ProfileIdentityRailProps) => {
    const hasFilledGear = Object.values(gearData).some((val) => typeof val === "string" && val.trim().length > 0);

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
        (hasFilledGear || isCustomizeMode || isOwnProfile);

    return (
        <aside className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4 lg:sticky lg:top-3">
            <GamerPassportCard
                passport={passport}
                isLoading={isPassportLoading}
                isError={isPassportError}
                isOwnProfile={isOwnProfile}
                isLinking={isSteamLinking}
                isRefreshing={isSteamRefreshing}
                onLinkSteam={onLinkSteam}
                onRefreshSteam={onRefreshSteam}
                t={t}
            />

            {/* Bio Card */}
            {showBio && (
                <div className={`bg-surface rounded-2xl p-5 flex flex-col gap-3 transition-all ${cardHiddenClass("playerIdentity")}`}>
                    {isCustomizeMode && (
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <AppIcon icon={User} className="text-primary text-sm" />
                                <h2 className="text-sm font-bold text-text">
                                    {t("profile.playerIdentityTitle", { defaultValue: "Giới thiệu" })}
                                </h2>
                            </div>
                            {renderVisibilityToggle("playerIdentity")}
                        </div>
                    )}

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
                <BattlestationLoadoutCard
                    ownerName={identity.name}
                    gearData={gearData}
                    isCustomizeMode={isCustomizeMode}
                    cardHiddenClass={cardHiddenClass("connectedAccounts")}
                    visibilityToggle={renderVisibilityToggle("connectedAccounts")}
                    t={t}
                    onGearChange={onGearChange}
                    onGearRemove={onGearRemove}
                />
            )}
        </aside>
    );
};
