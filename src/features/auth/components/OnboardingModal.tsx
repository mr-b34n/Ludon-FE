import { useState, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
    Check,
    ArrowRight,
    ArrowLeft,
    GameController,
    UsersThree,
    Crosshair,
    Sparkle,
} from "@phosphor-icons/react";
import { AppModal, SearchInput, Skeleton } from "@/shared/components/ui";
import { useAuthStore } from "../store/useAuthStore";
import { useGameStore } from "@/features/game/store/useGameStore";
import { useCommunitiesStore } from "@/features/community";
import { useGamesQuery, useCommunitiesQuery } from "@/shared/api/useQueries";
import { extractCommunityList } from "@/shared/api";
import { mapGameDtoToGameData } from "@/shared/api/types";
import { extractGamesList } from "@/features/game/utils/gameHubHelpers";
import { useTranslation } from "@/shared/hooks/useTranslate";

const ONBOARDING_STORAGE_KEY = "ludon_needs_onboarding";

interface OnboardingGameOption {
    slug: string;
    name: string;
    platform: string;
    imageUrl?: string;
}

const FALLBACK_MULTIPLATFORM_GAMES: OnboardingGameOption[] = [
    { slug: "valorant", name: "Valorant", platform: "Riot / PC" },
    { slug: "league-of-legends", name: "League of Legends", platform: "Riot / PC" },
    { slug: "counter-strike-2", name: "Counter-Strike 2", platform: "Steam / PC" },
    { slug: "genshin-impact", name: "Genshin Impact", platform: "PC / Mobile / PS" },
    { slug: "elden-ring", name: "Elden Ring", platform: "PC / Console" },
    { slug: "apex-legends", name: "Apex Legends", platform: "PC / Console" },
    { slug: "minecraft", name: "Minecraft", platform: "Cross-Platform" },
    { slug: "black-myth-wukong", name: "Black Myth: Wukong", platform: "Steam / PS5" },
];

function clearOnboardingFlag() {
    if (typeof window === "undefined") return;
    try {
        localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    } catch {
        // Ignore storage errors
    }
}

export function OnboardingModal() {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const user = useAuthStore((s) => s.user);
    const isLoggedIn = Boolean(user);

    const followedSlugs = useGameStore((s) => s.followedSlugs);
    const toggleFollowGame = useGameStore((s) => s.toggleFollowGame);

    const joinedCommunityIds = useCommunitiesStore((s) => s.joinedCommunityIds);
    const toggleJoin = useCommunitiesStore((s) => s.toggleJoin);

    const [dismissed, setDismissed] = useState(false);
    const [step, setStep] = useState<1 | 2>(1);
    const [gameSearch, setGameSearch] = useState("");
    const [joiningId, setJoiningId] = useState<string | null>(null);
    const [prevUserId, setPrevUserId] = useState<string | undefined>(user?.id);

    if (prevUserId !== user?.id) {
        setPrevUserId(user?.id);
        setDismissed(false);
        setStep(1);
    }

    const hasPendingOnboardingFlag = (() => {
        if (typeof window === "undefined") return false;
        try {
            return localStorage.getItem(ONBOARDING_STORAGE_KEY) === "1";
        } catch {
            return false;
        }
    })();

    const isOpen = isLoggedIn && !dismissed && hasPendingOnboardingFlag;

    const { data: rawGamesData, isLoading: isGamesLoading } = useGamesQuery(
        { limit: 24 },
        { enabled: isOpen }
    );

    const { data: rawCommunitiesData, isLoading: isCommunitiesLoading } = useCommunitiesQuery(
        { limit: 8 },
        { enabled: isOpen && step === 2 }
    );

    const gameOptions = useMemo<OnboardingGameOption[]>(() => {
        const remoteGames = extractGamesList(rawGamesData).map((dto) => {
            const mapped = mapGameDtoToGameData(dto);
            return {
                slug: mapped.slug,
                name: mapped.name,
                platform: mapped.tag || mapped.developer || "Multi-Platform",
                imageUrl: mapped.logoUrl || mapped.bannerUrl,
            };
        });

        const seen = new Set<string>();
        const merged: OnboardingGameOption[] = [];

        for (const item of [...remoteGames, ...FALLBACK_MULTIPLATFORM_GAMES]) {
            const key = item.slug.trim().toLowerCase();
            if (!key || seen.has(key)) continue;
            seen.add(key);
            merged.push(item);
        }

        const q = gameSearch.trim().toLowerCase();
        if (!q) return merged.slice(0, 12);
        return merged.filter(
            (g) =>
                g.name.toLowerCase().includes(q) ||
                g.slug.toLowerCase().includes(q) ||
                g.platform.toLowerCase().includes(q)
        );
    }, [rawGamesData, gameSearch]);

    const suggestedCommunities = useMemo(() => {
        return extractCommunityList(rawCommunitiesData).slice(0, 6);
    }, [rawCommunitiesData]);

    const handleClose = () => {
        clearOnboardingFlag();
        setDismissed(true);
    };

    const handleJumpToSquad = () => {
        clearOnboardingFlag();
        setDismissed(true);
        navigate({ to: "/squad" });
    };

    const handleToggleCommunity = async (communityId: string) => {
        if (joiningId) return;
        setJoiningId(communityId);
        try {
            await toggleJoin(communityId);
        } finally {
            setJoiningId(null);
        }
    };

    if (!isOpen || !isLoggedIn) return null;

    const followedSet = new Set(followedSlugs.map((s) => s.trim().toLowerCase()));
    const joinedSet = new Set(joinedCommunityIds.map((id) => String(id).toLowerCase()));

    return (
        <AppModal
            isOpen={isOpen}
            onClose={handleClose}
            maxWidth="xl"
            overlayId="onboarding-modal"
            icon={
                step === 1 ? (
                    <GameController className="w-5 h-5 text-primary" />
                ) : (
                    <UsersThree className="w-5 h-5 text-primary" />
                )
            }
            title={
                step === 1
                    ? t("onboarding.step1Title", { defaultValue: "Chọn tựa game yêu thích của bạn" })
                    : t("onboarding.step2Title", { defaultValue: "Tham gia cộng đồng & tìm đồng đội" })
            }
            subtitle={
                step === 1
                    ? t("onboarding.step1Desc", {
                          defaultValue: "Chọn các tựa game bạn đang chơi để cá nhân hóa bảng tin và tìm squad phù hợp.",
                      })
                    : t("onboarding.step2Desc", {
                          defaultValue: "Tham gia nhanh cộng đồng yêu thích hoặc nhảy thẳng vào Squad LFG để ghép đội ngay.",
                      })
            }
            panelClassName="border border-border max-h-[88vh]"
            bodyClassName="px-5 pt-3 pb-5 flex flex-col gap-4 space-y-0"
            footerClassName="px-5 py-3.5 border-t border-border bg-surface-inner/40 justify-between"
            footer={
                <>
                    <div className="flex items-center gap-2">
                        {step === 2 && (
                            <button
                                type="button"
                                onClick={() => setStep(1)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border hover:bg-surface-hover text-xs font-semibold text-text transition-colors cursor-pointer"
                            >
                                <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
                                <span>{t("common.back", { defaultValue: "Quay lại" })}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={handleClose}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer"
                        >
                            {t("onboarding.skip", { defaultValue: "Bỏ qua" })}
                        </button>
                    </div>

                    {step === 1 ? (
                        <button
                            type="button"
                            onClick={() => setStep(2)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                            <span>
                                {followedSlugs.length > 0
                                    ? t("onboarding.nextWithCount", {
                                          count: followedSlugs.length,
                                          defaultValue: `Tiếp tục (${followedSlugs.length})`,
                                      })
                                    : t("onboarding.next", { defaultValue: "Tiếp tục" })}
                            </span>
                            <ArrowRight weight="bold" className="w-3.5 h-3.5" />
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleClose}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                            <Check className="w-3.5 h-3.5" weight="bold" />
                            <span>{t("onboarding.finish", { defaultValue: "Hoàn tất" })}</span>
                        </button>
                    )}
                </>
            }
        >
            {/* Step Indicator & Progress Bar */}
            <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                        {t("onboarding.stepIndicator", {
                            step,
                            total: 2,
                            defaultValue: `Bước ${step} / 2`,
                        })}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-text-faint">
                        <Sparkle className="w-3 h-3 text-primary" />
                        {user?.name || user?.username}
                    </span>
                </div>
                <div className="w-full h-1 rounded-full bg-surface-inner overflow-hidden">
                    <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: step === 1 ? "50%" : "100%" }}
                    />
                </div>
            </div>

            {step === 1 ? (
                <>
                    <SearchInput
                        value={gameSearch}
                        onChange={setGameSearch}
                        placeholder={t("onboarding.searchGamesPlaceholder", {
                            defaultValue: "Tìm game (Valorant, LoL, CS2, Genshin, Elden Ring...)",
                        })}
                        inputClassName="py-2 text-xs"
                    />

                    {isGamesLoading && gameOptions.length === 0 ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {[1, 2, 3, 4, 5, 6].map((i) => (
                                <div
                                    key={i}
                                    className="flex items-center gap-2.5 p-2.5 rounded-xl bg-surface-inner border border-border"
                                >
                                    <Skeleton step={0} className="w-9 h-9 rounded-lg shrink-0" />
                                    <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                                        <Skeleton step={1} className="h-3 w-4/5 rounded" />
                                        <Skeleton step={2} className="h-2.5 w-1/2 rounded" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {gameOptions.map((game) => {
                                const isSelected = followedSet.has(game.slug.trim().toLowerCase());
                                return (
                                    <button
                                        key={game.slug}
                                        type="button"
                                        onClick={() => toggleFollowGame(game.slug)}
                                        aria-pressed={isSelected}
                                        className={`group relative flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                            isSelected
                                                ? "bg-primary/10 border-primary text-text shadow-xs"
                                                : "bg-surface-inner border-border hover:border-primary/50 hover:bg-surface-hover text-text"
                                        }`}
                                    >
                                        <div className="w-9 h-9 rounded-lg bg-surface border border-border overflow-hidden flex items-center justify-center shrink-0">
                                            {game.imageUrl ? (
                                                <img
                                                    src={game.imageUrl}
                                                    alt={game.name}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <GameController className="w-4 h-4 text-primary" />
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-xs font-bold text-text truncate">{game.name}</p>
                                            <p className="text-[10px] text-text-muted truncate">{game.platform}</p>
                                        </div>
                                        {isSelected && (
                                            <span className="w-5 h-5 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
                                                <Check className="w-3 h-3" weight="bold" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </>
            ) : (
                <>
                    {/* Direct Squad LFG CTA */}
                    <div className="p-4 rounded-xl bg-surface-inner border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                                <Crosshair weight="bold" className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-bold text-text">
                                    {t("onboarding.squadCtaTitle", { defaultValue: "Tìm đồng đội ngay tại Squad LFG" })}
                                </p>
                                <p className="text-[11px] text-text-muted mt-0.5">
                                    {t("onboarding.squadCtaDesc", {
                                        defaultValue: "Ghép đội nhanh theo tựa game, rank và khung giờ chơi.",
                                    })}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleJumpToSquad}
                            className="px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
                        >
                            <span>{t("onboarding.goToSquad", { defaultValue: "Vào Squad" })}</span>
                            <ArrowRight weight="bold" className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    {/* Suggested Communities */}
                    <div className="flex flex-col gap-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted">
                            {t("onboarding.suggestedCommunities", { defaultValue: "Cộng đồng đề xuất" })}
                        </h3>

                        {isCommunitiesLoading ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {[1, 2, 3, 4].map((i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-surface-inner border border-border"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <Skeleton step={0} className="w-9 h-9 rounded-lg shrink-0" />
                                            <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                                                <Skeleton step={1} className="h-3 w-3/4 rounded" />
                                                <Skeleton step={2} className="h-2.5 w-1/2 rounded" />
                                            </div>
                                        </div>
                                        <Skeleton step={3} className="h-7 w-16 rounded-lg shrink-0" />
                                    </div>
                                ))}
                            </div>
                        ) : suggestedCommunities.length === 0 ? (
                            <div className="p-4 rounded-xl bg-surface-inner border border-border text-xs text-text-muted text-center">
                                {t("onboarding.noSuggestedCommunities", {
                                    defaultValue: "Bạn có thể khám phá thêm cộng đồng sau ở mục Cộng đồng.",
                                })}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {suggestedCommunities.map((comm) => {
                                    const idStr = String(comm.id);
                                    const isJoined =
                                        joinedSet.has(idStr.toLowerCase()) ||
                                        Boolean((comm as { joined?: boolean }).joined);
                                    const membersCount = comm.members ?? comm.membersCount ?? 0;

                                    return (
                                        <div
                                            key={idStr}
                                            className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-surface-inner border border-border"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="w-9 h-9 rounded-lg bg-surface border border-border overflow-hidden flex items-center justify-center shrink-0">
                                                    {comm.logo ? (
                                                        <img
                                                            src={comm.logo}
                                                            alt={comm.name}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        <UsersThree className="w-4 h-4 text-primary" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-text truncate">{comm.name}</p>
                                                    <p className="text-[10px] text-text-muted truncate">
                                                        {membersCount.toLocaleString()}{" "}
                                                        {t("community.membersCount", { defaultValue: "thành viên" })}
                                                    </p>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                disabled={joiningId === idStr}
                                                onClick={() => void handleToggleCommunity(idStr)}
                                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                                                    isJoined
                                                        ? "bg-primary/15 text-primary border border-primary/30"
                                                        : "bg-surface hover:bg-surface-hover text-text border border-border"
                                                }`}
                                            >
                                                {isJoined
                                                    ? t("profile.joinedBadge", { defaultValue: "Đã tham gia" })
                                                    : t("community.join", { defaultValue: "Tham gia" })}
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            )}
        </AppModal>
    );
}
