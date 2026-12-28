import React, { useEffect, useMemo, useState } from "react";
import {
    Check,
    GameController,
    X,
} from "@phosphor-icons/react";
import type { CreateLibraryGameDto, LibraryGameDto, SteamSearchResultDto } from "@/shared/api/types";
import { useSearchGamesQuery } from "@/shared/api/useQueries";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { SearchInput, Spinner } from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { cn } from "@/shared/utils/cn";
import type { GameData } from "../types";
import { extractGamesList, findCatalogMatchForLibraryGame, slugifyGameName } from "../utils/gameHubHelpers";

const MAX_SAFE_INT4 = 2_000_000_000;
const MAX_GAME_NAME_LENGTH = 160;

export interface LibraryGameModalProps {
    isOpen: boolean;
    onClose: () => void;
    editingEntry: LibraryGameDto | null;
    catalogGames: readonly GameData[];
    existingLibraryGames: readonly LibraryGameDto[];
    isSubmitting: boolean;
    onSave: (payload: {
        id?: string;
        dto: CreateLibraryGameDto;
    }) => Promise<void>;
}

interface SearchCandidate {
    appid?: number;
    name: string;
    artwork?: string;
    subtitle?: string;
}

interface CatalogSearchPickerProps {
    catalogSearch: string;
    onSearchChange: (value: string) => void;
    isSearchingRemote: boolean;
    candidates: readonly SearchCandidate[];
    selectedAppid: string;
    currentName: string;
    ownedAppidSet: ReadonlySet<string>;
    onSelect: (candidate: SearchCandidate) => void;
}

const CatalogSearchPicker: React.FC<CatalogSearchPickerProps> = ({
    catalogSearch,
    onSearchChange,
    isSearchingRemote,
    candidates,
    selectedAppid,
    currentName,
    ownedAppidSet,
    onSelect,
}) => {
    const { t } = useTranslation();

    return (
        <div className="flex flex-col gap-2">
            <label className="text-xs font-semibold text-text-muted">
                {t("game.myGames.searchCatalogLabel")}
            </label>
            <SearchInput
                value={catalogSearch}
                onChange={onSearchChange}
                placeholder={t("game.myGames.searchCatalogPlaceholder")}
                loading={isSearchingRemote}
                autoFocus
                className="border-0 focus-within:ring-2 focus-within:ring-primary/40"
                inputClassName="text-xs py-2"
            />

            {candidates.length > 0 ? (
                <div className="max-h-60 overflow-y-auto rounded-xl bg-surface-inner/70 p-1.5 flex flex-col gap-1">
                    {candidates.map((c) => {
                        const isSelected =
                            (c.appid && String(c.appid) === selectedAppid) ||
                            (!c.appid && c.name.toLowerCase() === currentName.trim().toLowerCase());
                        const isOwned = Boolean(c.appid && ownedAppidSet.has(String(c.appid)));

                        return (
                            <button
                                key={`${c.appid || c.name}`}
                                type="button"
                                onClick={() => onSelect(c)}
                                className={cn(
                                    "w-full flex items-center justify-between gap-2.5 p-1.5 rounded-lg text-left transition-colors cursor-pointer",
                                    isSelected
                                        ? "bg-primary/15 text-text"
                                        : "hover:bg-surface-hover text-text"
                                )}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    {c.artwork ? (
                                        <img
                                            src={c.artwork}
                                            alt={c.name}
                                            className="w-12 h-7 rounded object-cover shrink-0 bg-black/40"
                                        />
                                    ) : (
                                        <div className="w-12 h-7 rounded bg-surface flex items-center justify-center shrink-0">
                                            <GameController className="w-3.5 h-3.5 text-text-faint" />
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <div className="text-xs font-semibold truncate">{c.name}</div>
                                        {c.subtitle && (
                                            <div className="text-[10px] text-text-muted truncate">
                                                {c.subtitle}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="shrink-0 flex items-center gap-1.5">
                                    {isOwned && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">
                                            {t("game.myGames.inLibraryShort")}
                                        </span>
                                    )}
                                    {isSelected && <Check className="w-3.5 h-3.5 text-primary" weight="bold" />}
                                </div>
                            </button>
                        );
                    })}
                </div>
            ) : catalogSearch.trim().length >= 2 && !isSearchingRemote ? (
                <div className="rounded-xl bg-surface-inner/40 px-3 py-4 text-center text-xs text-text-muted">
                    {t("game.noGamesFound")}
                </div>
            ) : null}
        </div>
    );
};

const LibraryGameModalContent: React.FC<Omit<LibraryGameModalProps, "isOpen">> = ({
    onClose,
    editingEntry,
    catalogGames,
    existingLibraryGames,
    isSubmitting,
    onSave,
}) => {
    const { t } = useTranslation();

    const [catalogSearch, setCatalogSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [matchedOwnedEntry, setMatchedOwnedEntry] = useState<LibraryGameDto | null>(null);

    const [selectedAppid, setSelectedAppid] = useState<string>(
        () => (editingEntry?.gameAppid ? String(editingEntry.gameAppid) : "")
    );
    const [name, setName] = useState(() => editingEntry?.name || "");
    const [logo, setLogo] = useState(() => editingEntry?.logo || "");
    const [hours, setHours] = useState<string>(() => String(editingEntry?.hours ?? 0));
    const [rank, setRank] = useState(() => editingEntry?.rank || "");
    const [achievements, setAchievements] = useState<string>(() =>
        editingEntry?.achievements !== undefined ? String(editingEntry.achievements) : ""
    );
    const [totalAchievements, setTotalAchievements] = useState<string>(() =>
        editingEntry?.totalAchievements !== undefined
            ? String(editingEntry.totalAchievements)
            : ""
    );
    const [formError, setFormError] = useState("");

    const typedOwnedMatch = useMemo(() => {
        if (editingEntry || matchedOwnedEntry) return null;
        const cleanName = name.trim().toLowerCase();
        if (!cleanName) return null;
        return (
            existingLibraryGames.find(
                (item) => item.name.trim().toLowerCase() === cleanName
            ) ?? null
        );
    }, [editingEntry, matchedOwnedEntry, name, existingLibraryGames]);

    const activeEntry = editingEntry ?? matchedOwnedEntry ?? typedOwnedMatch;

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(catalogSearch.trim());
        }, 280);
        return () => window.clearTimeout(timer);
    }, [catalogSearch]);

    const { data: remoteSearchData, isFetching: isSearchingRemote } = useSearchGamesQuery(
        debouncedSearch,
        1,
        10,
        { enabled: !editingEntry && debouncedSearch.length >= 2 }
    );

    const ownedAppidSet = useMemo(() => {
        const set = new Set<string>();
        for (const item of existingLibraryGames) {
            if (item.gameAppid) set.add(String(item.gameAppid));
        }
        return set;
    }, [existingLibraryGames]);

    const candidates = useMemo<SearchCandidate[]>(() => {
        if (editingEntry) return [];
        const q = catalogSearch.trim().toLowerCase();
        const byKey = new Map<string, SearchCandidate>();

        const remoteItems = extractGamesList(remoteSearchData) as SteamSearchResultDto[];
        for (const item of remoteItems) {
            if (!item.name) continue;
            const appidNum = typeof item.appid === "number" ? item.appid : Number(item.appid);
            const hasAppid = Number.isFinite(appidNum) && appidNum > 0;
            const key = hasAppid ? `app:${appidNum}` : `name:${item.name.toLowerCase()}`;
            const isNonSteam = appidNum === 999901 || appidNum >= 900000000;
            if (!byKey.has(key)) {
                byKey.set(key, {
                    appid: hasAppid ? appidNum : undefined,
                    name: item.name,
                    artwork:
                        (item as { headerImage?: string }).headerImage ||
                        (hasAppid && !isNonSteam
                            ? `https://cdn.akamai.steamstatic.com/steam/apps/${appidNum}/header.jpg`
                            : item.thumbnail || item.logo),
                    subtitle: hasAppid && !isNonSteam ? `Steam #${appidNum}` : undefined,
                });
            }
        }

        for (const g of catalogGames) {
            if (q && !g.name.toLowerCase().includes(q) && !g.slug.toLowerCase().includes(q)) {
                continue;
            }
            const matchedCatalog = findCatalogMatchForLibraryGame(
                { gameAppid: g.appid ? String(g.appid) : null, name: g.name },
                catalogGames
            );
            const appid = matchedCatalog?.appid ?? g.appid;
            const key = appid ? `app:${appid}` : `name:${g.name.toLowerCase()}`;
            if (!byKey.has(key)) {
                byKey.set(key, {
                    appid,
                    name: g.name,
                    artwork: g.headerImage || g.bannerUrl || g.logoUrl,
                    subtitle: g.developer || (appid ? `Steam #${appid}` : undefined),
                });
            }
        }

        return Array.from(byKey.values()).slice(0, 8);
    }, [editingEntry, catalogSearch, remoteSearchData, catalogGames]);

    const findExistingEntryForCandidate = (candidate: SearchCandidate): LibraryGameDto | null => {
        const candidateSlug = slugifyGameName(candidate.name);
        return (
            existingLibraryGames.find((item) => {
                if (candidate.appid && item.gameAppid && String(item.gameAppid) === String(candidate.appid)) {
                    return true;
                }
                return slugifyGameName(item.name) === candidateSlug;
            }) ?? null
        );
    };

    const handleSelectCandidate = (candidate: SearchCandidate) => {
        const existing = findExistingEntryForCandidate(candidate);
        setSelectedAppid(candidate.appid ? String(candidate.appid) : "");
        setName(candidate.name);
        setFormError("");

        if (existing) {
            setMatchedOwnedEntry(existing);
            setLogo(existing.logo || candidate.artwork || "");
            setHours(String(existing.hours ?? 0));
            setRank(existing.rank || "");
            setAchievements(existing.achievements !== undefined ? String(existing.achievements) : "");
            setTotalAchievements(
                existing.totalAchievements !== undefined ? String(existing.totalAchievements) : ""
            );
        } else {
            setMatchedOwnedEntry(null);
            setLogo(candidate.artwork || "");
        }
    };

    const handleClearSelection = () => {
        setSelectedAppid("");
        setMatchedOwnedEntry(null);
        setName("");
        setLogo("");
        setFormError("");
    };

    const handleSafeClose = () => {
        if (isSubmitting) return;
        onClose();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) {
            setFormError(t("game.myGames.nameRequired"));
            return;
        }
        if (trimmedName.length > MAX_GAME_NAME_LENGTH) {
            setFormError(t("game.myGames.nameTooLong"));
            return;
        }

        const rawHours = hours.trim() === "" ? 0 : Number(hours);
        if (!Number.isFinite(rawHours) || rawHours < 0 || rawHours > MAX_SAFE_INT4) {
            setFormError(t("game.myGames.hoursRangeError"));
            return;
        }
        const parsedHours = Math.round(rawHours);

        const rawUnlocked = achievements.trim() !== "" ? Number(achievements) : undefined;
        const rawTotal = totalAchievements.trim() !== "" ? Number(totalAchievements) : undefined;
        if (
            (rawUnlocked !== undefined &&
                (!Number.isFinite(rawUnlocked) || rawUnlocked < 0 || rawUnlocked > MAX_SAFE_INT4)) ||
            (rawTotal !== undefined &&
                (!Number.isFinite(rawTotal) || rawTotal < 0 || rawTotal > MAX_SAFE_INT4))
        ) {
            setFormError(t("game.myGames.achievementsMaxError"));
            return;
        }

        const parsedAchievements = rawUnlocked !== undefined ? Math.round(rawUnlocked) : undefined;
        const parsedTotal = rawTotal !== undefined ? Math.round(rawTotal) : undefined;

        if (
            parsedAchievements !== undefined &&
            parsedAchievements > 0 &&
            (parsedTotal === undefined || parsedTotal <= 0 || parsedAchievements > parsedTotal)
        ) {
            setFormError(t("game.myGames.achievementsRangeError"));
            return;
        }

        const trimmedLogo = logo.trim();
        if (trimmedLogo && !/^https?:\/\//i.test(trimmedLogo)) {
            setFormError(t("game.myGames.coverUrlInvalid"));
            return;
        }

        const isEditing = Boolean(activeEntry?.id);
        const trimmedRank = rank.trim();

        // In edit mode, send empty strings / 0 explicitly so backend clears nullable fields
        const dto: CreateLibraryGameDto = {
            name: trimmedName,
            hours: parsedHours,
            ...(selectedAppid && /^\d+$/.test(selectedAppid) ? { gameAppid: selectedAppid } : {}),
            ...(isEditing
                ? {
                      logo: trimmedLogo,
                      rank: trimmedRank,
                      achievements: parsedAchievements ?? 0,
                      totalAchievements: parsedTotal ?? 0,
                  }
                : {
                      ...(trimmedLogo ? { logo: trimmedLogo } : {}),
                      ...(trimmedRank ? { rank: trimmedRank } : {}),
                      ...(parsedAchievements !== undefined ? { achievements: parsedAchievements } : {}),
                      ...(parsedTotal !== undefined ? { totalAchievements: parsedTotal } : {}),
                  }),
        };

        try {
            await onSave({
                id: activeEntry?.id,
                dto,
            });
            onClose();
        } catch (err: unknown) {
            const msg = (err as { message?: string })?.message || t("game.myGames.saveError");
            setFormError(msg);
        }
    };

    return (
        <AppModal
            isOpen={true}
            onClose={handleSafeClose}
            title={activeEntry ? t("game.myGames.editModalTitle") : t("game.myGames.addModalTitle")}
            icon={<GameController className="w-5 h-5 text-primary" />}
            maxWidth="md"
            footer={
                <div className="w-full flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={handleSafeClose}
                        disabled={isSubmitting}
                        className="px-4 py-2 rounded-xl bg-surface-inner hover:bg-surface-hover disabled:opacity-50 text-xs font-semibold text-text-muted hover:text-text transition-colors cursor-pointer"
                    >
                        {t("common.cancel")}
                    </button>
                    <button
                        type="submit"
                        form="my-games-library-form"
                        disabled={isSubmitting || !name.trim()}
                        className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                        {isSubmitting && <Spinner size="xs" />}
                        <span>{t("common.save")}</span>
                    </button>
                </div>
            }
        >
            <form
                id="my-games-library-form"
                onSubmit={handleSubmit}
                noValidate
                className="flex flex-col gap-4"
            >
                {formError && (
                    <div className="p-3 rounded-xl bg-rose-500/12 text-rose-400 text-xs font-medium">
                        {formError}
                    </div>
                )}

                {!editingEntry && (
                    <CatalogSearchPicker
                        catalogSearch={catalogSearch}
                        onSearchChange={setCatalogSearch}
                        isSearchingRemote={isSearchingRemote}
                        candidates={candidates}
                        selectedAppid={selectedAppid}
                        currentName={name}
                        ownedAppidSet={ownedAppidSet}
                        onSelect={handleSelectCandidate}
                    />
                )}

                {!editingEntry && Boolean(selectedAppid || name.trim() || typedOwnedMatch) && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-primary/10 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                            <Check className="w-3.5 h-3.5 text-primary shrink-0" weight="bold" />
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span className="font-semibold text-text truncate">{name}</span>
                                    {selectedAppid && (
                                        <span className="text-[10px] text-text-muted shrink-0">
                                            #{selectedAppid}
                                        </span>
                                    )}
                                </div>
                                {(matchedOwnedEntry || typedOwnedMatch) && (
                                    <div className="text-[10px] text-emerald-400 font-semibold">
                                        {t("game.myGames.updatingOwnedNote")}
                                    </div>
                                )}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={handleClearSelection}
                            className="text-text-muted hover:text-text cursor-pointer p-0.5"
                            title={t("common.close")}
                        >
                            <X weight="bold" className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}

                {Boolean(activeEntry) && (
                    <>
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-text-muted">
                                {t("game.myGames.gameNameLabel")} <span className="text-rose-400">*</span>
                            </label>
                            <input
                                type="text"
                                maxLength={MAX_GAME_NAME_LENGTH}
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value);
                                    if (formError) setFormError("");
                                }}
                                placeholder={t("game.myGames.gameNamePlaceholder")}
                                className="w-full bg-surface-inner rounded-xl px-3.5 py-2.5 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-semibold text-text-muted">
                                    {t("game.myGames.hoursLabel")}
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    max={MAX_SAFE_INT4}
                                    value={hours}
                                    onChange={(e) => {
                                        setHours(e.target.value);
                                        if (formError) setFormError("");
                                    }}
                                    className="w-full bg-surface-inner rounded-xl px-3.5 py-2.5 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40 tabular-nums"
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-semibold text-text-muted">
                                    {t("game.myGames.rankLabel")}
                                </label>
                                <input
                                    type="text"
                                    maxLength={120}
                                    value={rank}
                                    onChange={(e) => {
                                        setRank(e.target.value);
                                        if (formError) setFormError("");
                                    }}
                                    placeholder={t("game.myGames.rankPlaceholder")}
                                    className="w-full bg-surface-inner rounded-xl px-3.5 py-2.5 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-semibold text-text-muted">
                                    {t("game.myGames.achievementsUnlockedLabel")}
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    max={MAX_SAFE_INT4}
                                    value={achievements}
                                    onChange={(e) => {
                                        setAchievements(e.target.value);
                                        if (formError) setFormError("");
                                    }}
                                    placeholder="0"
                                    className="w-full bg-surface-inner rounded-xl px-3.5 py-2.5 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40 tabular-nums"
                                />
                            </div>
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-semibold text-text-muted">
                                    {t("game.myGames.achievementsTotalLabel")}
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    max={MAX_SAFE_INT4}
                                    value={totalAchievements}
                                    onChange={(e) => {
                                        setTotalAchievements(e.target.value);
                                        if (formError) setFormError("");
                                    }}
                                    placeholder="0"
                                    className="w-full bg-surface-inner rounded-xl px-3.5 py-2.5 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40 tabular-nums"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs font-semibold text-text-muted">
                                {t("game.myGames.coverUrlLabel")}
                            </label>
                            <input
                                type="url"
                                maxLength={1024}
                                value={logo}
                                onChange={(e) => {
                                    setLogo(e.target.value);
                                    if (formError) setFormError("");
                                }}
                                placeholder="https://..."
                                className="w-full bg-surface-inner rounded-xl px-3.5 py-2.5 text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40"
                            />
                        </div>
                    </>
                )}
            </form>
        </AppModal>
    );
};

export const LibraryGameModal: React.FC<LibraryGameModalProps> = ({
    isOpen,
    editingEntry,
    ...rest
}) => {
    if (!isOpen) return null;
    return (
        <LibraryGameModalContent
            key={editingEntry?.id || "new-library-game"}
            editingEntry={editingEntry}
            {...rest}
        />
    );
};
