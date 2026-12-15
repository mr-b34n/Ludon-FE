import { useMemo, useState, type MouseEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppIcon } from "@/shared/components/ui/Icon";
import { EmptyState, SearchInput, Skeleton, Spinner, TabBar } from "@/shared/components/ui";
import {
    GameController,
    Plus,
    Trash,
    CaretRight,
    PencilSimple,
    Check,
    X,
    MagnifyingGlass,
    SquaresFour,
    ListBullets,
} from "@phosphor-icons/react";
import type { CreateLibraryGameDto, LibraryGameDto } from "@/shared/api/types";
import { mapGameDtoToGameData } from "@/shared/api/types";
import { useGamesQuery } from "@/shared/api/useQueries";
import {
    LibraryGameModal,
    extractGamesList,
    slugifyGameName,
    type GameData,
} from "@/features/game";
import type { LibraryGame } from "../../types";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";

interface GamesTabProps {
    games?: LibraryGame[];
    rawLibraryGames?: LibraryGameDto[];
    isLoading?: boolean;
    isOwnProfile?: boolean;
    onSaveGame?: (payload: { id?: string; dto: CreateLibraryGameDto }) => Promise<void>;
    onAddGame?: (game: { name: string; hours?: number; rank?: string; logo?: string }) => Promise<void> | void;
    onDeleteGame?: (id: string | number) => Promise<void> | void;
    deletingGameId?: string | null;
    isSubmitting?: boolean;
    t?: TranslateFn;
}

type LibraryViewMode = "grid" | "list";

interface GameArtworkBoxProps {
    src?: string;
    alt: string;
    hasFailed: boolean;
    onError: () => void;
    className?: string;
    iconClassName?: string;
}

const GameArtworkBox = ({
    src,
    alt,
    hasFailed,
    onError,
    className = "w-full h-full object-cover",
    iconClassName = "text-2xl",
}: GameArtworkBoxProps) => {
    if (!src || hasFailed) {
        return (
            <div className="w-full h-full flex items-center justify-center bg-surface text-text-faint">
                <AppIcon icon={GameController} className={iconClassName} />
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={alt}
            loading="lazy"
            className={className}
            onError={onError}
        />
    );
};

interface GameRowActionsProps {
    gameId?: string | number;
    canEdit: boolean;
    canDelete: boolean;
    confirmDeleteId: string | null;
    deletingGameId: string | null;
    variant: "overlay" | "inline";
    onEdit: (id: string | number) => void;
    onArmDelete: (id: string) => void;
    onCancelDelete: () => void;
    onConfirmDelete: (id: string | number) => void;
    t: TranslateFn;
}

const GameRowActions = ({
    gameId,
    canEdit,
    canDelete,
    confirmDeleteId,
    deletingGameId,
    variant,
    onEdit,
    onArmDelete,
    onCancelDelete,
    onConfirmDelete,
    t,
}: GameRowActionsProps) => {
    if (gameId === undefined || (!canEdit && !canDelete)) return null;

    const idStr = String(gameId);
    const isConfirming = confirmDeleteId === idStr;
    const isDeleting = deletingGameId === idStr;

    const stopAndRun = (e: MouseEvent, fn: () => void) => {
        e.stopPropagation();
        fn();
    };

    const btnBase =
        variant === "overlay"
            ? "w-7 h-7 rounded-lg flex items-center justify-center text-xs transition-colors cursor-pointer"
            : "p-2 rounded-xl flex items-center justify-center text-xs transition-colors cursor-pointer";

    const neutralStyle =
        variant === "overlay"
            ? "text-white/85 hover:text-white hover:bg-white/15"
            : "bg-surface hover:bg-surface-hover text-text-muted hover:text-text";

    const dangerIdleStyle =
        variant === "overlay"
            ? "text-white/85 hover:text-accent-400 hover:bg-white/15 disabled:opacity-45"
            : "bg-surface hover:bg-accent-500/12 disabled:opacity-45 text-text-muted hover:text-accent-400";

    const containerClass =
        variant === "overlay"
            ? `flex items-center gap-0.5 rounded-xl bg-black/65 backdrop-blur-sm p-0.5 transition-opacity ${
                  isConfirming || isDeleting
                      ? "opacity-100"
                      : "opacity-90 sm:opacity-0 sm:group-hover:opacity-100 group-focus-within:opacity-100"
              }`
            : "flex items-center gap-1.5";

    return (
        <div className={containerClass} onClick={(e) => e.stopPropagation()}>
            {canEdit && !isConfirming && (
                <button
                    type="button"
                    onClick={(e) => stopAndRun(e, () => onEdit(gameId))}
                    title={t("game.myGames.editEntry")}
                    aria-label={t("game.myGames.editEntry")}
                    className={`${btnBase} ${neutralStyle}`}
                >
                    <AppIcon icon={PencilSimple} />
                </button>
            )}

            {canDelete &&
                (isConfirming ? (
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            disabled={isDeleting}
                            onClick={(e) => stopAndRun(e, () => onConfirmDelete(gameId))}
                            title={t("common.confirm", { defaultValue: "Xác nhận xóa" })}
                            aria-label={t("common.confirm", { defaultValue: "Xác nhận xóa" })}
                            className={`${btnBase} bg-accent-500 text-white hover:opacity-90 disabled:opacity-50`}
                        >
                            {isDeleting ? <Spinner size="xs" /> : <AppIcon icon={Check} />}
                        </button>
                        <button
                            type="button"
                            onClick={(e) => stopAndRun(e, onCancelDelete)}
                            title={t("common.cancel", { defaultValue: "Hủy" })}
                            aria-label={t("common.cancel", { defaultValue: "Hủy" })}
                            className={`${btnBase} ${neutralStyle}`}
                        >
                            <AppIcon icon={X} />
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        disabled={isDeleting}
                        onClick={(e) => stopAndRun(e, () => onArmDelete(idStr))}
                        title={t("profile.removeFromLibrary")}
                        aria-label={t("profile.removeFromLibrary")}
                        className={`${btnBase} ${dangerIdleStyle}`}
                    >
                        {isDeleting ? <Spinner size="xs" /> : <AppIcon icon={Trash} />}
                    </button>
                ))}
        </div>
    );
};

export const GamesTab = ({
    games,
    rawLibraryGames = [],
    isLoading = false,
    isOwnProfile = false,
    onSaveGame,
    onAddGame,
    onDeleteGame,
    deletingGameId = null,
    isSubmitting = false,
    t: propT,
}: GamesTabProps) => {
    const { t: hookT } = useTranslation();
    const t = propT || hookT;
    const navigate = useNavigate();

    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState<LibraryGameDto | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
    const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});

    const [searchQuery, setSearchQuery] = useState("");
    const [viewMode, setViewMode] = useState<LibraryViewMode>("grid");

    const { data: apiGamesData } = useGamesQuery(
        { limit: 50 },
        { enabled: isOwnProfile && isAddModalOpen }
    );

    const catalogGames = useMemo<GameData[]>(() => {
        return extractGamesList(apiGamesData).map((item) => mapGameDtoToGameData(item));
    }, [apiGamesData]);

    const handleNavigateToGame = (game: LibraryGame) => {
        const targetSlug =
            game.slug ||
            (game.gameAppid ? String(game.gameAppid).trim() : "") ||
            slugifyGameName(game.name);
        navigate({ to: "/game/$gameSlug", params: { gameSlug: targetSlug } });
    };

    const handleOpenAddModal = () => {
        setEditingEntry(null);
        setIsAddModalOpen(true);
    };

    const handleOpenEditModal = (gameId?: string | number) => {
        if (gameId === undefined) return;
        const found = rawLibraryGames.find((entry) => entry.id === String(gameId)) || null;
        if (!found) return;
        setEditingEntry(found);
        setIsAddModalOpen(true);
    };

    const handleCloseAddModal = () => {
        setIsAddModalOpen(false);
        setEditingEntry(null);
    };

    const handleSaveModal = async (payload: { id?: string; dto: CreateLibraryGameDto }) => {
        if (onSaveGame) {
            await onSaveGame(payload);
            return;
        }
        if (onAddGame && !payload.id) {
            await onAddGame({
                name: payload.dto.name,
                hours: payload.dto.hours,
                rank: payload.dto.rank,
                logo: payload.dto.logo,
            });
        }
    };

    const handleConfirmDelete = (gameId: string | number) => {
        setConfirmDeleteId(null);
        onDeleteGame?.(gameId);
    };

    const markLogoFailed = (key: string) => {
        setFailedLogos((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
    };

    const displayGames = useMemo(() => (games && games.length > 0 ? games : []), [games]);

    const filteredGames = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return displayGames;
        return displayGames.filter((game) => game.name.toLowerCase().includes(query));
    }, [displayGames, searchQuery]);

    return (
        <div className="flex flex-col gap-5 w-full animate-fade-in">
            {isLoading ? (
                <div className="bg-surface rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex flex-col gap-2">
                            <Skeleton step={0} className="h-5 w-32 rounded-lg" />
                            <Skeleton step={1} className="h-3.5 w-24 rounded-lg" />
                        </div>
                        <Skeleton step={2} className="h-9 w-28 rounded-xl" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                        {[1, 2, 3, 4, 5, 6].map((i) => (
                            <div key={i} className="rounded-2xl overflow-hidden bg-surface-inner flex flex-col">
                                <Skeleton step={0} className="aspect-[16/9] w-full rounded-none" />
                                <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                                    <Skeleton step={1} className="h-4 w-3/5 rounded-md" />
                                    <Skeleton step={2} className="h-3.5 w-3.5 rounded" />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ) : displayGames.length === 0 ? (
                <EmptyState
                    icon={<AppIcon icon={GameController} />}
                    iconClassName="bg-surface-inner text-text-faint"
                    title={t("profile.empty.gamesTitle", { defaultValue: "Thư viện trống" })}
                    description={
                        isOwnProfile
                            ? t("profile.empty.gamesDesc", { defaultValue: "Chưa có tựa game nào trong thư viện của bạn." })
                            : t("profile.empty.gamesDescOther", { defaultValue: "Người dùng này chưa thêm game vào thư viện." })
                    }
                    action={
                        isOwnProfile && (onSaveGame || onAddGame) ? (
                            <button
                                type="button"
                                onClick={handleOpenAddModal}
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                                <AppIcon icon={Plus} />
                                <span>{t("profile.addGameBtn", { defaultValue: "Thêm game" })}</span>
                            </button>
                        ) : undefined
                    }
                />
            ) : (
                <div className="flex flex-col gap-5 bg-surface rounded-2xl p-5 sm:p-6">
                    {/* Library Header & Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                            <h3 className="text-base sm:text-lg font-extrabold text-text tracking-tight">
                                {t("profile.tabs.library", { defaultValue: "Thư viện" })}
                            </h3>
                            <p className="text-xs text-text-muted tabular-nums">
                                {t("profile.libraryCountSummary", {
                                    count: displayGames.length,
                                    defaultValue: `${displayGames.length} tựa game`,
                                })}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 ml-auto">
                            {displayGames.length >= 3 && (
                                <SearchInput
                                    value={searchQuery}
                                    onChange={setSearchQuery}
                                    placeholder={t("profile.librarySearchPlaceholder", { defaultValue: "Tìm game..." })}
                                    className="w-40 sm:w-48"
                                    inputClassName="py-1.5 text-xs"
                                />
                            )}

                            {displayGames.length >= 2 && (
                                <TabBar<LibraryViewMode>
                                    items={[
                                        {
                                            id: "grid",
                                            label: t("profile.libraryViewGrid", { defaultValue: "Dạng lưới" }),
                                            icon: <AppIcon icon={SquaresFour} weight={viewMode === "grid" ? "fill" : "regular"} />,
                                            hideLabel: true,
                                        },
                                        {
                                            id: "list",
                                            label: t("profile.libraryViewList", { defaultValue: "Dạng danh sách" }),
                                            icon: <AppIcon icon={ListBullets} weight="bold" />,
                                            hideLabel: true,
                                        },
                                    ]}
                                    value={viewMode}
                                    onChange={setViewMode}
                                    ariaLabel={t("profile.tabs.library", { defaultValue: "Thư viện" })}
                                    variant="segmented"
                                    size="sm"
                                    className="p-0.5 bg-surface-inner"
                                />
                            )}

                            {isOwnProfile && (onSaveGame || onAddGame) && (
                                <button
                                    type="button"
                                    onClick={handleOpenAddModal}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                                >
                                    <AppIcon icon={Plus} className="text-xs" />
                                    <span>{t("profile.addGameBtn")}</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Search Empty State */}
                    {filteredGames.length === 0 ? (
                        <EmptyState
                            variant="inner"
                            className="py-10 px-6"
                            icon={<AppIcon icon={MagnifyingGlass} />}
                            iconClassName="bg-surface text-text-faint"
                            title={t("profile.libraryNoMatchTitle", { defaultValue: "Không có game khớp bộ lọc" })}
                            action={
                                searchQuery.trim() ? (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery("")}
                                        className="px-3.5 py-1.5 rounded-xl bg-surface hover:bg-surface-hover text-xs font-semibold text-primary transition-colors cursor-pointer"
                                    >
                                        {t("profile.libraryResetFilters", { defaultValue: "Xóa bộ lọc" })}
                                    </button>
                                ) : undefined
                            }
                        />
                    ) : viewMode === "grid" ? (
                        /* Landscape 16:9 Cohesive Grid */
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                            {filteredGames.map((game) => {
                                const logoKey = String(game.id ?? game.name);

                                return (
                                    <article
                                        key={logoKey}
                                        className="group rounded-2xl overflow-hidden bg-surface-inner hover:bg-surface-hover/90 transition-colors flex flex-col"
                                    >
                                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface">
                                            <button
                                                type="button"
                                                onClick={() => handleNavigateToGame(game)}
                                                className="block w-full h-full text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                                            >
                                                <GameArtworkBox
                                                    src={game.logo || game.banner || game.coverUrl || game.iconUrl}
                                                    alt={game.name}
                                                    hasFailed={Boolean(failedLogos[logoKey])}
                                                    onError={() => markLogoFailed(logoKey)}
                                                    className="w-full h-full object-cover"
                                                />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15 pointer-events-none" />
                                            </button>

                                            {isOwnProfile && (
                                                <div className="absolute top-2 right-2 z-10">
                                                    <GameRowActions
                                                        gameId={game.id}
                                                        canEdit={Boolean(onSaveGame)}
                                                        canDelete={Boolean(onDeleteGame)}
                                                        confirmDeleteId={confirmDeleteId}
                                                        deletingGameId={deletingGameId}
                                                        variant="overlay"
                                                        onEdit={handleOpenEditModal}
                                                        onArmDelete={setConfirmDeleteId}
                                                        onCancelDelete={() => setConfirmDeleteId(null)}
                                                        onConfirmDelete={handleConfirmDelete}
                                                        t={t}
                                                    />
                                                </div>
                                            )}
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => handleNavigateToGame(game)}
                                            className="px-3.5 py-3 flex items-center justify-between gap-2 text-left w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                                        >
                                            <h4 className="font-bold text-sm text-text group-hover:text-primary transition-colors truncate leading-snug">
                                                {game.name}
                                            </h4>
                                            <AppIcon
                                                icon={CaretRight}
                                                weight="bold"
                                                className="text-xs text-text-faint group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0"
                                            />
                                        </button>
                                    </article>
                                );
                            })}
                        </div>
                    ) : (
                        /* Compact List View */
                        <div className="flex flex-col gap-2">
                            {filteredGames.map((game) => {
                                const logoKey = String(game.id ?? game.name);

                                return (
                                    <div
                                        key={logoKey}
                                        className="group rounded-2xl bg-surface-inner hover:bg-surface-hover transition-colors p-3 flex items-center gap-3.5"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => handleNavigateToGame(game)}
                                            className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                        >
                                            <div className="w-20 sm:w-28 aspect-[16/9] rounded-xl overflow-hidden bg-surface shrink-0">
                                                <GameArtworkBox
                                                    src={game.logo || game.banner || game.coverUrl || game.iconUrl}
                                                    alt={game.name}
                                                    hasFailed={Boolean(failedLogos[logoKey])}
                                                    onError={() => markLogoFailed(logoKey)}
                                                    className="w-full h-full object-cover"
                                                    iconClassName="text-lg"
                                                />
                                            </div>

                                            <h4 className="font-bold text-sm text-text group-hover:text-primary transition-colors truncate flex-1">
                                                {game.name}
                                            </h4>

                                            <AppIcon
                                                icon={CaretRight}
                                                weight="bold"
                                                className="text-xs text-text-faint group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mr-1"
                                            />
                                        </button>

                                        {isOwnProfile && (
                                            <div className="shrink-0">
                                                <GameRowActions
                                                    gameId={game.id}
                                                    canEdit={Boolean(onSaveGame)}
                                                    canDelete={Boolean(onDeleteGame)}
                                                    confirmDeleteId={confirmDeleteId}
                                                    deletingGameId={deletingGameId}
                                                    variant="inline"
                                                    onEdit={handleOpenEditModal}
                                                    onArmDelete={setConfirmDeleteId}
                                                    onCancelDelete={() => setConfirmDeleteId(null)}
                                                    onConfirmDelete={handleConfirmDelete}
                                                    t={t}
                                                />
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Shared Add / Edit Library Game Modal (Steam/Catalog Search + Manual) */}
            <LibraryGameModal
                isOpen={isAddModalOpen}
                onClose={handleCloseAddModal}
                editingEntry={editingEntry}
                catalogGames={catalogGames}
                existingLibraryGames={rawLibraryGames}
                isSubmitting={isSubmitting}
                onSave={handleSaveModal}
            />
        </div>
    );
};

export { GamesTab as LibraryTab };
