import React, { useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { CaretDown as faChevronDown } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { Switch } from "@/shared/components/ui";

export interface PostSettingsSectionProps {
    allowComments: boolean;
    onAllowCommentsChange: (v: boolean) => void;
    pinned: boolean;
    onPinnedChange: (v: boolean) => void;
    isSpoiler: boolean;
    onSpoilerChange: (v: boolean) => void;
    isNsfw: boolean;
    onNsfwChange: (v: boolean) => void;
    canPin?: boolean;
}

export const PostSettingsSection: React.FC<PostSettingsSectionProps> = ({
    allowComments,
    onAllowCommentsChange,
    pinned,
    onPinnedChange,
    isSpoiler,
    onSpoilerChange,
    isNsfw,
    onNsfwChange,
    canPin = false,
}) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const hasActiveModifiers = (canPin && pinned) || isSpoiler || isNsfw || !allowComments;

    return (
        <div className="pt-3 border-t border-border/60 shrink-0">
            {/* Single-line lightweight trigger */}
            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => setIsOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-text transition-colors select-none cursor-pointer py-1"
                >
                    <FontAwesomeIcon weight="bold"
                        icon={faChevronDown}
                        className={`text-[9px] text-text-faint transition-transform duration-150 ${
                            isOpen ? "rotate-180 text-primary" : ""
                        }`}
                    />
                    <span>{t('feed.postSettings')}</span>

                    {/* Subtle inline summary badges when collapsed */}
                    {hasActiveModifiers && !isOpen && (
                        <span className="flex items-center gap-1.5 ml-2">
                            {!allowComments && (
                                <span className="text-[10px] text-text-faint font-medium bg-surface-hover px-1.5 py-0.2 rounded">
                                    {t("feed.commentsOffBadge")}
                                </span>
                            )}
                            {isSpoiler && (
                                <span className="text-[10px] text-amber-400 font-medium bg-amber-400/10 px-1.5 py-0.2 rounded">
                                    {t("post.spoilerBadge")}
                                </span>
                            )}
                            {isNsfw && (
                                <span className="text-[10px] text-rose-400 font-medium bg-rose-400/10 px-1.5 py-0.2 rounded">
                                    {t("post.nsfwShortBadge")}
                                </span>
                            )}
                            {pinned && (
                                <span className="text-[10px] text-primary font-medium bg-primary/10 px-1.5 py-0.2 rounded">
                                    {t("feed.pinnedBadge")}
                                </span>
                            )}
                        </span>
                    )}
                </button>
            </div>

            {/* Expanded lightweight settings: No card backgrounds, no borders, order: Allow comments, Spoiler, NSFW, Pin post */}
            {isOpen && (
                <div className="flex flex-wrap items-center gap-x-8 gap-y-3 pt-2.5 pb-1 animate-fade-in text-xs">
                    {/* 1. Allow comments */}
                    <div
                        className="flex items-center gap-2.5 cursor-pointer select-none"
                        onClick={() => onAllowCommentsChange(!allowComments)}
                    >
                        <span className="text-xs font-medium text-text-muted hover:text-text transition-colors">
                            {t('feed.allowComments')}
                        </span>
                        <Switch
                            size="xs"
                            checked={allowComments}
                            onCheckedChange={onAllowCommentsChange}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={t('feed.allowComments')}
                        />
                    </div>

                    {/* 2. Spoiler */}
                    <div
                        className="flex items-center gap-2.5 cursor-pointer select-none"
                        onClick={() => onSpoilerChange(!isSpoiler)}
                    >
                        <span className="text-xs font-medium text-text-muted hover:text-text transition-colors">
                            {t('feed.warningSpoiler')}
                        </span>
                        <Switch
                            size="xs"
                            checked={isSpoiler}
                            onCheckedChange={onSpoilerChange}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={t('feed.warningSpoiler')}
                        />
                    </div>

                    {/* 3. NSFW */}
                    <div
                        className="flex items-center gap-2.5 cursor-pointer select-none"
                        onClick={() => onNsfwChange(!isNsfw)}
                    >
                        <span className="text-xs font-medium text-text-muted hover:text-text transition-colors">
                            {t('feed.warningNsfw')}
                        </span>
                        <Switch
                            size="xs"
                            checked={isNsfw}
                            onCheckedChange={onNsfwChange}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={t('feed.warningNsfw')}
                        />
                    </div>

                    {/* 4. Pin post (Admin / Community Staff only) */}
                    {canPin && (
                        <div
                            className="flex items-center gap-2.5 cursor-pointer select-none"
                            onClick={() => onPinnedChange(!pinned)}
                        >
                            <span className="text-xs font-medium text-text-muted hover:text-text transition-colors">
                                {t('feed.pinPost')}
                            </span>
                            <Switch
                                size="xs"
                                checked={pinned}
                                onCheckedChange={onPinnedChange}
                                onClick={(e) => e.stopPropagation()}
                                aria-label={t('feed.pinPost')}
                            />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
