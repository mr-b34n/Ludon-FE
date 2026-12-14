import React from "react";
import { useNavigate } from "@tanstack/react-router";
import {
    ArrowClockwise,
    BookmarkSimple,
    Compass,
    GameController as Gamepad2,
    Plus,
    SignIn,
} from "@phosphor-icons/react";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { EmptyState, ErrorState, Pagination } from "@/shared/components/ui";
import { DISCOVER_PAGE_LIMIT, useMyGamesHub } from "../hooks/useMyGamesHub";
import type { GameData } from "../types";
import { isGameOwnedInIndex } from "../utils/gameHubHelpers";
import { GameCard } from "./GameCard";
import { GameGridSkeleton, LibraryListSkeleton } from "./GameCardSkeleton";
import { LibraryGameCard } from "./LibraryGameCard";
import { LibraryGameModal } from "./LibraryGameModal";
import { MyGamesToolbar } from "./MyGamesToolbar";

export const GamesHubPage: React.FC = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    useDocumentTitle(t("common.game"));

    const hub = useMyGamesHub();

    const renderCatalogCards = (games: readonly GameData[]) => (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {games.map((game) => {
                const slugLower = game.slug.toLowerCase();
                return (
                    <GameCard
                        key={`${game.appid || game.slug}`}
                        game={game}
                        isInLibrary={isGameOwnedInIndex(game, hub.ownershipIndex)}
                        isAddingToLibrary={hub.addingSlugSet.has(slugLower)}
                        onAddToLibrary={hub.handleQuickAddToLibrary}
                    />
                );
            })}
        </div>
    );

    const renderEmptySearch = () => (
        <EmptyState
            variant="inner"
            icon={<Gamepad2 className="w-7 h-7" />}
            iconClassName="bg-surface text-text-faint"
            title={t("game.noGamesFound")}
            description={t("game.noGamesFoundDesc")}
            action={
                hub.hasActiveFilters ? (
                    <button
                        type="button"
                        onClick={hub.resetFilters}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-hover text-xs font-semibold text-text transition-colors cursor-pointer"
                    >
                        <ArrowClockwise weight="bold" className="w-3.5 h-3.5" />
                        <span>{t("game.myGames.clearFilters")}</span>
                    </button>
                ) : undefined
            }
        />
    );

    return (
        <div className="w-full pb-16 flex flex-col gap-5 animate-fade-in">
            <h1 className="sr-only">{t("common.game", { defaultValue: "Games Hub" })}</h1>
            <MyGamesToolbar
                activeTab={hub.activeTab}
                onTabChange={hub.handleTabChange}
                isLoggedIn={hub.isLoggedIn}
                onOpenAddModal={hub.openAddModal}
            />

            {hub.activeTab === "library" && (
                <>
                    {!hub.isLoggedIn ? (
                        <EmptyState
                            variant="inner"
                            icon={<Gamepad2 className="w-7 h-7" />}
                            title={t("game.myGames.guestLibraryTitle")}
                            description={t("game.myGames.guestLibraryDesc")}
                            action={
                                <div className="flex flex-wrap items-center justify-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => navigate({ to: "/auth" })}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                                    >
                                        <SignIn weight="bold" className="w-4 h-4" />
                                        <span>{t("authenticate.login")}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => hub.handleTabChange("discover")}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface hover:bg-surface-hover text-xs font-semibold text-text transition-colors cursor-pointer"
                                    >
                                        <Compass className="w-4 h-4" />
                                        <span>{t("game.myGames.browseCatalog")}</span>
                                    </button>
                                </div>
                            }
                        />
                    ) : hub.isLibraryLoading && hub.libraryGames.length === 0 ? (
                        <LibraryListSkeleton count={5} />
                    ) : hub.isLibraryError ? (
                        <ErrorState
                            variant="default"
                            message={t("game.myGames.loadErrorTitle")}
                            onRetry={() => void hub.refetchLibrary()}
                            retryLabel={t("game.myGames.retry")}
                        />
                    ) : hub.libraryGames.length === 0 ? (
                        <EmptyState
                            variant="inner"
                            icon={<Gamepad2 className="w-7 h-7" />}
                            iconClassName="bg-surface text-text-faint"
                            title={t("game.myGames.emptyLibraryTitle")}
                            description={t("game.myGames.emptyLibraryDesc")}
                            action={
                                <div className="flex flex-wrap items-center justify-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={hub.openAddModal}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                                    >
                                        <Plus className="w-3.5 h-3.5" weight="bold" />
                                        <span>{t("game.myGames.addFirstGame")}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => hub.handleTabChange("discover")}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-surface hover:bg-surface-hover text-xs font-semibold text-text transition-colors cursor-pointer"
                                    >
                                        <Compass className="w-4 h-4" />
                                        <span>{t("game.myGames.browseCatalog")}</span>
                                    </button>
                                </div>
                            }
                        />
                    ) : (
                        <>
                            {hub.filteredLibraryGames.length === 0 ? (
                                renderEmptySearch()
                            ) : (
                                <div className="flex flex-col gap-2.5">
                                    {hub.filteredLibraryGames.map((entry) => (
                                        <LibraryGameCard
                                            key={entry.id}
                                            entry={entry}
                                            catalogGames={hub.catalogGames}
                                            onEdit={hub.openEditModal}
                                            onDelete={hub.handleDeleteLibraryGame}
                                            isDeleting={hub.deletingId === entry.id}
                                        />
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </>
            )}

            {hub.activeTab === "following" && (
                <>
                    {hub.followedSlugs.length === 0 ? (
                        <EmptyState
                            variant="inner"
                            icon={<BookmarkSimple className="w-7 h-7" />}
                            iconClassName="bg-surface text-text-faint"
                            title={t("game.myGames.emptyFollowingTitle")}
                            description={t("game.myGames.emptyFollowingDesc")}
                            action={
                                <button
                                    type="button"
                                    onClick={() => hub.handleTabChange("discover")}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                                >
                                    <Compass className="w-4 h-4" />
                                    <span>{t("game.myGames.browseCatalog")}</span>
                                </button>
                            }
                        />
                    ) : hub.filteredFollowingGames.length === 0 ? (
                        renderEmptySearch()
                    ) : (
                        renderCatalogCards(hub.filteredFollowingGames)
                    )}
                </>
            )}

            {hub.activeTab === "discover" && (
                <>
                    {(hub.isCatalogLoading && hub.catalogGames.length === 0) ||
                    (hub.isRemoteDiscoverSearch && hub.isDiscoverSearching && !hub.hasRemoteSearchData) ? (
                        <GameGridSkeleton count={6} />
                    ) : hub.isCatalogError && hub.catalogGames.length === 0 ? (
                        <ErrorState
                            variant="default"
                            message={t("game.myGames.loadErrorTitle")}
                            onRetry={() => void hub.refetchCatalog()}
                            retryLabel={t("game.myGames.retry")}
                        />
                    ) : hub.filteredDiscoverGames.length === 0 ? (
                        renderEmptySearch()
                    ) : (
                        <>
                            {renderCatalogCards(hub.filteredDiscoverGames)}

                            {!hub.isRemoteDiscoverSearch && hub.discoverPagination.totalPages > 1 && (
                                <Pagination
                                    currentPage={hub.discoverPagination.page}
                                    totalPages={hub.discoverPagination.totalPages}
                                    totalItems={hub.discoverPagination.total}
                                    itemsPerPage={DISCOVER_PAGE_LIMIT}
                                    onPageChange={hub.setDiscoverPage}
                                />
                            )}
                        </>
                    )}
                </>
            )}

            <LibraryGameModal
                isOpen={hub.isModalOpen}
                onClose={hub.closeModal}
                editingEntry={hub.editingEntry}
                catalogGames={hub.catalogGames}
                existingLibraryGames={hub.libraryGames}
                isSubmitting={hub.isSavingModal}
                onSave={hub.handleSaveModal}
            />
        </div>
    );
};
