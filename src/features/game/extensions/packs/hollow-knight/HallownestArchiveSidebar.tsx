import { useMemo } from "react";
import { ArrowSquareOut as faExternalLinkAlt } from "@phosphor-icons/react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    AppleBrandIcon as faApple,
    LinuxBrandIcon as faLinux,
    PlaystationBrandIcon as faPlaystation,
    SteamBrandIcon as faSteam,
    WindowsBrandIcon as faWindows,
    XboxBrandIcon as faXbox,
} from "@/shared/components/ui/BrandIcons";
import { useTranslation } from "@/shared/hooks/useTranslate";
import type { GameCategoryItem } from "../../../types";
import type { GameExtensionSlotProps } from "../../types";

type FeatureGroupId = "play" | "platform" | "remote" | "other";

interface FeatureGroup {
    id: FeatureGroupId;
    label: string;
    items: GameCategoryItem[];
}

// Official Steam Store appdetails category IDs, mapped purely on the frontend
// so grouping stays locale-independent without any backend processing.
const STEAM_PLAY_CATEGORY_IDS: ReadonlySet<number> = new Set([
    1, 2, 9, 13, 14, 18, 20, 24, 28, 31, 36, 37, 38, 39, 47, 48, 49, 52, 53,
    54, 55, 56, 57, 58, 59, 60, 61, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74,
    75, 76, 77, 78, 79,
]);

const STEAM_PLATFORM_CATEGORY_IDS: ReadonlySet<number> = new Set([
    8, 15, 16, 17, 22, 23, 25, 29, 30, 35, 40, 51, 63,
]);

const STEAM_REMOTE_CATEGORY_IDS: ReadonlySet<number> = new Set([
    27, 41, 42, 43, 44, 62,
]);

const getPlatformIcon = (platform: string) => {
    const p = platform.toLowerCase();
    if (p.includes("win") || p.includes("pc")) return { icon: faWindows, title: "Windows" };
    if (p.includes("mac") || p.includes("apple") || p.includes("osx")) return { icon: faApple, title: "macOS" };
    if (p.includes("linux")) return { icon: faLinux, title: "Linux" };
    if (p.includes("ps") || p.includes("playstation")) return { icon: faPlaystation, title: "PlayStation" };
    if (p.includes("xbox")) return { icon: faXbox, title: "Xbox" };
    return null;
};

const classifyFeatureByDescription = (description: string): FeatureGroupId => {
    const text = description.toLowerCase();
    if (
        text.includes("remote play") ||
        text.includes("family sharing") ||
        text.includes("cross-platform")
    ) {
        return "remote";
    }
    if (
        text.includes("achievement") ||
        text.includes("cloud") ||
        text.includes("trading card") ||
        text.includes("workshop") ||
        text.includes("leaderboard") ||
        text.includes("stats") ||
        text.includes("anti-cheat") ||
        text.includes("vac") ||
        text.includes("in-app")
    ) {
        return "platform";
    }
    if (
        text.includes("single-player") ||
        text.includes("multi-player") ||
        text.includes("co-op") ||
        text.includes("pvp") ||
        text.includes("controller") ||
        text.includes("vr") ||
        text.includes("captions") ||
        text.includes("playable") ||
        text.includes("split screen") ||
        text.includes("shared")
    ) {
        return "play";
    }
    return "other";
};

export const classifySteamFeature = (category: GameCategoryItem): FeatureGroupId => {
    const rawId =
        typeof category.id === "number"
            ? category.id
            : Number(category.id.trim());

    if (Number.isInteger(rawId) && rawId > 0) {
        if (STEAM_REMOTE_CATEGORY_IDS.has(rawId)) return "remote";
        if (STEAM_PLATFORM_CATEGORY_IDS.has(rawId)) return "platform";
        if (STEAM_PLAY_CATEGORY_IDS.has(rawId)) return "play";
    }

    return classifyFeatureByDescription(category.description);
};

export const groupGameFeatures = (categories: readonly GameCategoryItem[]): FeatureGroup[] => {
    const buckets: Record<FeatureGroupId, GameCategoryItem[]> = {
        play: [],
        platform: [],
        remote: [],
        other: [],
    };

    for (const cat of categories) {
        buckets[classifySteamFeature(cat)].push(cat);
    }

    const ordered: FeatureGroup[] = [
        { id: "play", label: "Play & Controls", items: buckets.play },
        { id: "platform", label: "Platform & Milestones", items: buckets.platform },
        { id: "remote", label: "Remote & Sharing", items: buckets.remote },
        { id: "other", label: "Other", items: buckets.other },
    ];

    return ordered.filter((g) => g.items.length > 0);
};

const FEATURE_GROUP_LABEL_KEYS = {
    play: "game.hollowKnight.featureGroupPlay",
    platform: "game.hollowKnight.featureGroupPlatform",
    remote: "game.hollowKnight.featureGroupRemote",
    other: "game.hollowKnight.featureGroupOther",
} as const satisfies Record<FeatureGroupId, string>;

export const HallownestArchiveSidebar = ({ game }: GameExtensionSlotProps) => {
    const { t } = useTranslation();

    const isFree = game.isFree;
    const featureGroups = useMemo(
        () => groupGameFeatures(game.categories || []),
        [game.categories]
    );
    const showGroupLabels = featureGroups.length > 1;

    return (
        <aside className="w-full lg:w-80 shrink-0 lg:sticky lg:top-20 lg:self-start flex flex-col gap-7 text-sm">
            {/* 1. GAME DETAILS — Hallownest Archive */}
            <section data-game-sidebar-card="details" className="flex flex-col">
                <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border/40">
                    <h3 className="hk-font-display text-[11px] font-bold uppercase tracking-[0.2em] text-text">
                        {t("game.gameDetailsTitle")}
                    </h3>
                    <span
                        aria-hidden="true"
                        className="text-[11px] uppercase tracking-[0.18em] select-none"
                        style={{ color: "var(--hk-gold)" }}
                    >
                        {t("game.hollowKnight.archiveLabel")}
                    </span>
                </div>

                <dl className="flex flex-col text-xs">
                    {game.developer && (
                        <div
                            data-game-detail-row="true"
                            className="py-2 border-b border-border/20 last:border-b-0 flex justify-between items-baseline gap-4"
                        >
                            <dt className="text-text-muted shrink-0">{t("game.developer")}</dt>
                            <dd className="text-text font-medium text-right break-words">
                                {game.developer}
                            </dd>
                        </div>
                    )}

                    {game.publisher && (
                        <div
                            data-game-detail-row="true"
                            className="py-2 border-b border-border/20 last:border-b-0 flex justify-between items-baseline gap-4"
                        >
                            <dt className="text-text-muted shrink-0">{t("game.publisher")}</dt>
                            <dd className="text-text font-medium text-right break-words">
                                {game.publisher}
                            </dd>
                        </div>
                    )}

                    {game.releaseDate && (
                        <div
                            data-game-detail-row="true"
                            className="py-2 border-b border-border/20 last:border-b-0 flex justify-between items-baseline gap-4"
                        >
                            <dt className="text-text-muted shrink-0">{t("game.releaseDate")}</dt>
                            <dd className="flex items-center gap-1.5 text-right tabular-nums">
                                <span className="text-text font-medium">{game.releaseDate}</span>
                                {game.releaseDateComingSoon && (
                                    <span
                                        className="text-[11px] uppercase tracking-[0.12em] font-semibold"
                                        style={{ color: "var(--hk-gold)" }}
                                    >
                                        {t("game.soonBadge")}
                                    </span>
                                )}
                            </dd>
                        </div>
                    )}

                    {isFree === true && (
                        <div
                            data-game-detail-row="true"
                            className="py-2 border-b border-border/20 last:border-b-0 flex justify-between items-baseline gap-4"
                        >
                            <dt className="text-text-muted shrink-0">{t("game.price")}</dt>
                            <dd className="text-text font-medium text-right">
                                {t("game.freeToPlay")}
                            </dd>
                        </div>
                    )}

                    {game.platforms && game.platforms.length > 0 && (
                        <div
                            data-game-detail-row="true"
                            className="py-2 border-b border-border/20 last:border-b-0 flex justify-between items-center gap-4"
                        >
                            <dt className="text-text-muted shrink-0">{t("game.platforms")}</dt>
                            <dd className="flex items-center gap-3">
                                {game.platforms.map((platform, idx) => {
                                    const info = getPlatformIcon(platform);
                                    return info ? (
                                        <span
                                            key={`${platform}-${idx}`}
                                            title={info.title}
                                            className="text-sm text-text-muted hover:text-text transition-colors cursor-default"
                                        >
                                            <FontAwesomeIcon icon={info.icon} />
                                        </span>
                                    ) : (
                                        <span
                                            key={`${platform}-${idx}`}
                                            className="text-xs text-text font-medium"
                                        >
                                            {platform}
                                        </span>
                                    );
                                })}
                            </dd>
                        </div>
                    )}
                </dl>

                {game.steamAvailable === true && game.steamUrl && (
                    <div className="pt-2.5 mt-0.5 border-t border-border/20">
                        <a
                            data-game-steam-link="true"
                            href={game.steamUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-xs text-text-muted hover:text-primary border-b border-transparent hover:border-primary/45 pb-0.5 transition-colors group"
                        >
                            <FontAwesomeIcon icon={faSteam} className="text-sm opacity-80 group-hover:opacity-100" />
                            <span>{t("game.steamStore")}</span>
                            <FontAwesomeIcon icon={faExternalLinkAlt} className="text-[11px] opacity-65 group-hover:opacity-100" />
                        </a>
                    </div>
                )}
            </section>

            {/* 2. FEATURES — Charm Collection Inspired */}
            {featureGroups.length > 0 && (
                <section data-game-sidebar-card="features" className="flex flex-col gap-3.5">
                    <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-border/40">
                        <h3 className="hk-font-display text-[11px] font-bold uppercase tracking-[0.2em] text-text">
                            {t("game.featuresShort")}
                        </h3>
                        <span
                            aria-hidden="true"
                            className="text-[11px] uppercase tracking-[0.18em] select-none tabular-nums"
                            style={{ color: "var(--hk-gold)" }}
                        >
                            {game.categories?.length}
                        </span>
                    </div>

                    <div className="flex flex-col gap-4">
                        {featureGroups.map((group) => (
                            <div key={group.id} data-hk-feature-group={group.id} className="flex flex-col gap-1">
                                {showGroupLabels && (
                                    <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-text-muted mb-1">
                                        {t(FEATURE_GROUP_LABEL_KEYS[group.id])}
                                    </h4>
                                )}
                                <ul className="flex flex-col gap-0.5">
                                    {group.items.map((cat, idx) => (
                                        <li
                                            key={`${cat.id}-${idx}`}
                                            data-game-feature-badge="true"
                                            className="py-[3px] px-1.5 -mx-1.5 rounded-sm flex items-center gap-2.5 text-xs text-text/90 hover:text-text hover:bg-surface/40 transition-colors cursor-default group"
                                        >
                                            <span
                                                aria-hidden="true"
                                                className="hk-feature-notch w-1.5 h-1.5 rotate-45 border shrink-0 transition-colors"
                                            />
                                            <span className="leading-snug">{cat.description}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </section>
            )}
        </aside>
    );
};
