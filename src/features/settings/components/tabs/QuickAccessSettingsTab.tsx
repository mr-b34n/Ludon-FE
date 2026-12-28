import { useState, useMemo } from 'react';
import {
    Check,
    CheckCircle as CheckCircle2,
    ArrowLeft,
    ArrowRight,
    ArrowClockwise,
    X,
    GameController as Gamepad2,
} from '@phosphor-icons/react';
import { useAuthStore } from '@/features/auth';
import {
    findMatchingSelectedSlugForSteamGame,
    findSteamGameForSlug,
} from '@/features/game/utils/gameHubHelpers';
import { useSteamLinkAction } from '@/features/steam/hooks/useSteamLinkAction';
import {
    buildSteamInitRedirectPath,
    getSteamGameIconCandidates,
} from '@/features/steam/utils/steamLinkHelpers';
import { useMySteamStatusQuery } from '@/shared/api/useQueries';
import type { SteamOwnedGameDto } from '@/shared/api/types';
import { useTranslation } from '@/shared/hooks/useTranslate';
import {
    Button,
    SectionHeader,
    Spinner,
    SearchInput,
    EmptyState,
} from '@/shared/components/ui';
import { SteamBrandIcon } from '@/shared/components/ui/BrandIcons';
import { cn } from '@/shared/utils/cn';

interface QuickAccessSettingsTabProps {
    tempSelectedSlugs: string[];
    saveQuickAccessSuccess: boolean;
    isSavingQuickAccess: boolean;
    hasUnsavedQuickAccess: boolean;
    onSaveQuickAccess: () => void;
    onResetQuickAccess: () => void;
    onMoveGame: (slug: string, direction: "up" | "down") => void;
    onToggleSelectSlug: (slug: string) => void;
}

const MAX_SLOTS = 4;

interface GameIconAvatarProps {
    candidates: string[];
    alt: string;
    sizeClass: string;
    iconSizeClass?: string;
}

function GameIconAvatar({
    candidates,
    alt,
    sizeClass,
    iconSizeClass = "size-3.5",
}: GameIconAvatarProps) {
    const [failedUrls, setFailedUrls] = useState<string[]>([]);
    const activeSrc = candidates.find((url) => !failedUrls.includes(url));

    if (!activeSrc) {
        return (
            <div
                className={cn(
                    sizeClass,
                    "aspect-square rounded-md bg-primary/15 text-primary flex items-center justify-center shrink-0"
                )}
            >
                <Gamepad2 className={iconSizeClass} />
            </div>
        );
    }

    return (
        <img
            src={activeSrc}
            alt={alt}
            onError={() =>
                setFailedUrls((prev) => (prev.includes(activeSrc) ? prev : [...prev, activeSrc]))
            }
            className={cn(
                sizeClass,
                "aspect-square rounded-md object-cover bg-surface-inner shrink-0"
            )}
        />
    );
}

export function QuickAccessSettingsTab({
    tempSelectedSlugs,
    saveQuickAccessSuccess,
    isSavingQuickAccess,
    hasUnsavedQuickAccess,
    onSaveQuickAccess,
    onResetQuickAccess,
    onMoveGame,
    onToggleSelectSlug,
}: QuickAccessSettingsTabProps) {
    const { t } = useTranslation();
    const [searchQuery, setSearchQuery] = useState('');
    const isLoggedIn = useAuthStore((state) => Boolean(state.user));
    const { isLinking: isLinkingSteam, startSteamLink } = useSteamLinkAction();

    const {
        data: steamStatus,
        isLoading: isSteamLoading,
        isError: isSteamError,
        isFetching: isSteamFetching,
        refetch: refetchSteamStatus,
    } = useMySteamStatusQuery({
        enabled: isLoggedIn,
        includeGames: true,
    });

    const steamGames = useMemo<SteamOwnedGameDto[]>(() => {
        if (!steamStatus?.linked || !Array.isArray(steamStatus.games)) {
            return [];
        }
        return steamStatus.games;
    }, [steamStatus]);

    const filteredGames = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return steamGames;
        return steamGames.filter(
            (g) =>
                g.name.toLowerCase().includes(query) ||
                String(g.appid).includes(query)
        );
    }, [steamGames, searchQuery]);

    const slots = Array.from({ length: MAX_SLOTS }, (_, index) => {
        const slug = tempSelectedSlugs[index];
        const normalized = slug ? slug.trim().toLowerCase() : '';
        const game = normalized ? findSteamGameForSlug(normalized, steamGames) : undefined;
        return { index, slug, game };
    });

    const isFull = tempSelectedSlugs.length >= MAX_SLOTS;
    const isSteamLinked = steamStatus?.linked === true;

    const renderLibrarySectionBody = () => {
        if (isSteamLoading && !steamStatus) {
            return (
                <div className="p-6 rounded-2xl bg-surface-inner/60 flex items-center justify-center gap-2.5 text-xs text-text-muted">
                    <Spinner size={14} />
                    <span>{t('common.loading', { defaultValue: 'Đang tải...' })}</span>
                </div>
            );
        }

        if (isSteamError && !steamStatus) {
            return (
                <EmptyState
                    variant="inner"
                    className="py-10"
                    icon={<Gamepad2 />}
                    title={t('settings.quickAccess.steamLoadError', {
                        defaultValue: 'Không thể tải thư viện game Steam. Vui lòng thử lại.',
                    })}
                    action={
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={isSteamFetching}
                            onClick={() => void refetchSteamStatus()}
                        >
                            {isSteamFetching ? (
                                <Spinner size={14} />
                            ) : (
                                <ArrowClockwise weight="bold" className="size-3.5" />
                            )}
                            <span>{t('settings.account.steam.retryBtn', { defaultValue: 'Thử lại' })}</span>
                        </Button>
                    }
                />
            );
        }

        if (!steamStatus?.linked) {
            return (
                <EmptyState
                    variant="inner"
                    className="py-10"
                    icon={<SteamBrandIcon className="size-6" />}
                    title={t('settings.quickAccess.steamUnlinkedTitle', {
                        defaultValue: 'Chưa liên kết tài khoản Steam',
                    })}
                    description={t('settings.quickAccess.steamUnlinkedDesc', {
                        defaultValue:
                            'Hãy liên kết tài khoản Steam để chọn và ghim các tựa game trong thư viện của bạn lên thanh điều hướng.',
                    })}
                    action={
                        <Button
                            type="button"
                            size="sm"
                            disabled={isLinkingSteam}
                            onClick={() =>
                                void startSteamLink(buildSteamInitRedirectPath('/settings', 'quickAccess'))
                            }
                        >
                            {isLinkingSteam ? (
                                <Spinner size={14} />
                            ) : (
                                <SteamBrandIcon className="size-4" />
                            )}
                            <span>
                                {isLinkingSteam
                                    ? t('settings.account.steam.linkingBtn', {
                                          defaultValue: 'Đang chuyển hướng...',
                                      })
                                    : t('settings.quickAccess.linkSteamBtn', {
                                          defaultValue: 'Liên kết tài khoản Steam',
                                      })}
                            </span>
                        </Button>
                    }
                />
            );
        }

        if (steamGames.length === 0) {
            return (
                <EmptyState
                    variant="inner"
                    className="py-10"
                    icon={<Gamepad2 />}
                    title={t('settings.quickAccess.steamEmptyTitle', {
                        defaultValue: 'Chưa có game Steam nào để ghim',
                    })}
                    description={
                        steamStatus.isPrivateOrEmpty
                            ? t('settings.quickAccess.steamEmptyPrivateDesc', {
                                  defaultValue:
                                      'Không thấy game từ Steam. Hãy bật công khai mục Chi tiết trò chơi (Game details) trong quyền riêng tư Steam rồi thử lại.',
                              })
                            : t('settings.quickAccess.steamEmptyDesc', {
                                  defaultValue: 'Thư viện Steam của bạn hiện chưa có tựa game nào.',
                              })
                    }
                    action={
                        <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            disabled={isSteamFetching}
                            onClick={() => void refetchSteamStatus()}
                        >
                            {isSteamFetching ? (
                                <Spinner size={14} />
                            ) : (
                                <ArrowClockwise weight="bold" className="size-3.5" />
                            )}
                            <span>{t('settings.account.steam.retryBtn', { defaultValue: 'Thử lại' })}</span>
                        </Button>
                    }
                />
            );
        }

        if (filteredGames.length === 0) {
            return (
                <EmptyState
                    variant="inner"
                    className="py-10"
                    icon={<Gamepad2 />}
                    title={t('settings.quickAccess.noGamesFound', {
                        query: searchQuery,
                        defaultValue: `Không tìm thấy tựa game nào phù hợp với từ khóa "${searchQuery}".`,
                    })}
                />
            );
        }

        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                {filteredGames.map((game) => {
                    const matchedSlug = findMatchingSelectedSlugForSteamGame(
                        game,
                        tempSelectedSlugs
                    );
                    const isPinned = Boolean(matchedSlug);
                    const isDisabled = isSavingQuickAccess || (!isPinned && isFull);
                    const iconCandidates = getSteamGameIconCandidates(
                        game.appid,
                        game.iconUrl ?? game.imgIconUrl
                    );

                    return (
                        <button
                            key={game.appid}
                            type="button"
                            role="checkbox"
                            aria-checked={isPinned}
                            disabled={isDisabled}
                            onClick={() => onToggleSelectSlug(matchedSlug ?? String(game.appid))}
                            className={cn(
                                'w-full p-2.5 rounded-xl transition-colors duration-150 flex items-center gap-3 text-left min-w-0',
                                isDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                                isPinned
                                    ? 'bg-primary/[0.08] hover:bg-primary/[0.12]'
                                    : 'bg-surface-inner/80 hover:bg-surface-hover'
                            )}
                        >
                            <span
                                aria-hidden="true"
                                className={cn(
                                    'size-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors',
                                    isPinned
                                        ? 'bg-primary border-primary text-white'
                                        : 'border-border-strong bg-surface text-transparent'
                                )}
                            >
                                <Check weight="bold" className="size-3" />
                            </span>

                            <GameIconAvatar
                                candidates={iconCandidates}
                                alt={game.name}
                                sizeClass="size-6"
                            />

                            <span className="text-xs font-bold text-text truncate flex-1">
                                {game.name}
                            </span>
                        </button>
                    );
                })}
            </div>
        );
    };

    return (
        <div className="space-y-8 animate-tab-enter">
            {/* Success Banner */}
            {saveQuickAccessSuccess && (
                <div className="p-4 bg-emerald-500/10 text-emerald-400 rounded-2xl text-xs font-bold flex items-center gap-2.5 animate-fade-in shadow-xs">
                    <CheckCircle2 className="size-4.5 shrink-0" />
                    <span>{t('settings.quickAccess.saveSuccess', { defaultValue: 'Đã cập nhật lối tắt thành công!' })}</span>
                </div>
            )}

            {/* 4 Pinned Slots Compact Grid (hidden when Steam is not linked) */}
            {isSteamLinked && (
                <div className="space-y-3.5">
                    <SectionHeader
                        headingAs="h2"
                        title={t('settings.quickAccess.pinnedList', { defaultValue: 'Vị trí ghim lối tắt' })}
                        subtitle={`${tempSelectedSlugs.length}/${MAX_SLOTS}`}
                        className="flex-wrap"
                        action={
                            <div className="flex items-center gap-2">
                                {hasUnsavedQuickAccess && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        disabled={isSavingQuickAccess}
                                        onClick={onResetQuickAccess}
                                        className="bg-surface-inner hover:bg-surface-hover text-text-muted hover:text-text font-bold"
                                    >
                                        {t('common.reset', { defaultValue: 'Đặt lại' })}
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={isSavingQuickAccess || !hasUnsavedQuickAccess}
                                    onClick={onSaveQuickAccess}
                                    className="bg-primary hover:bg-primary-hover text-white font-bold shadow-md shadow-primary/25"
                                >
                                    {isSavingQuickAccess && <Spinner size={14} />}
                                    <span>{t('common.saveChanges', { defaultValue: 'Lưu thay đổi' })}</span>
                                </Button>
                            </div>
                        }
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {slots.map(({ index, slug, game }) => {
                            if (slug) {
                                const displayName = game?.name || slug.replace(/-/g, ' ');
                                const iconCandidates = game
                                    ? getSteamGameIconCandidates(
                                          game.appid,
                                          game.iconUrl ?? game.imgIconUrl
                                      )
                                    : [];

                                return (
                                    <div
                                        key={slug}
                                        className="p-2.5 rounded-xl bg-surface-inner flex items-center justify-between gap-2.5 min-w-0 select-none"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                            <GameIconAvatar
                                                candidates={iconCandidates}
                                                alt={displayName}
                                                sizeClass="size-6"
                                            />
                                            <span className="text-xs font-bold text-text truncate capitalize">
                                                {displayName}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                type="button"
                                                disabled={index === 0 || isSavingQuickAccess}
                                                onClick={() => onMoveGame(slug, 'up')}
                                                title={t('settings.quickAccess.moveLeft', { defaultValue: 'Di chuyển lên / sang trái' })}
                                                aria-label={t('settings.quickAccess.moveLeft', { defaultValue: 'Di chuyển lên / sang trái' })}
                                                className="size-6.5 rounded-lg bg-surface hover:bg-surface-hover disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center text-text-muted hover:text-text transition-colors"
                                            >
                                                <ArrowLeft weight="bold" className="size-3" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={index === tempSelectedSlugs.length - 1 || isSavingQuickAccess}
                                                onClick={() => onMoveGame(slug, 'down')}
                                                title={t('settings.quickAccess.moveRight', { defaultValue: 'Di chuyển xuống / sang phải' })}
                                                aria-label={t('settings.quickAccess.moveRight', { defaultValue: 'Di chuyển xuống / sang phải' })}
                                                className="size-6.5 rounded-lg bg-surface hover:bg-surface-hover disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center text-text-muted hover:text-text transition-colors"
                                            >
                                                <ArrowRight weight="bold" className="size-3" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isSavingQuickAccess}
                                                onClick={() => onToggleSelectSlug(slug)}
                                                title={t('settings.quickAccess.removeShortcut', { defaultValue: 'Gỡ khỏi lối tắt' })}
                                                aria-label={t('settings.quickAccess.removeShortcut', { defaultValue: 'Gỡ khỏi lối tắt' })}
                                                className="size-6.5 rounded-lg bg-surface hover:bg-rose-500/15 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center text-text-muted hover:text-rose-400 transition-colors"
                                            >
                                                <X weight="bold" className="size-3" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            }

                            return (
                                <div
                                    key={`empty-${index}`}
                                    className="p-2.5 rounded-xl border border-dashed border-border/60 flex items-center justify-center min-h-[46px] text-[11px] text-text-faint select-none"
                                >
                                    {t('settings.quickAccess.slotNumber', {
                                        slot: index + 1,
                                        defaultValue: `Vị trí #${index + 1}`,
                                    })}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Steam Library Selection & Search Area */}
            <div className="space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <SectionHeader
                        headingAs="h2"
                        title={t('settings.quickAccess.gameLibraryTitle', { defaultValue: 'Thư viện Steam của bạn' })}
                        subtitle={t('settings.quickAccess.gameLibraryDesc', {
                            defaultValue:
                                'Chỉ hiển thị các game trong thư viện Steam của bạn để ghim lối tắt (tạm ẩn game ngoài Steam).',
                        })}
                    />

                    {steamGames.length > 0 && (
                        <SearchInput
                            value={searchQuery}
                            onChange={setSearchQuery}
                            placeholder={t('settings.quickAccess.searchPlaceholder', { defaultValue: 'Tìm kiếm game Steam...' })}
                            className="w-full sm:w-64"
                            inputClassName="text-xs py-2"
                        />
                    )}
                </div>

                {renderLibrarySectionBody()}
            </div>
        </div>
    );
}
