import { useState, useMemo, useEffect, useRef } from "react";
import { Users, ClockCounterClockwise as History, ArrowRight, Check } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { type CommunityData } from "@/features/community";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { SearchInput } from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";

interface CommunityDrawerModalProps {
    isOpen: boolean;
    onClose: () => void;
    joinedCommunities: CommunityData[];
    activeCommunityId: string | null;
    onSelectCommunity: (id: string | null) => void;
    recentIds: string[];
}

export const CommunityDrawerModal = ({
    isOpen,
    onClose,
    joinedCommunities,
    activeCommunityId,
    onSelectCommunity,
    recentIds,
}: CommunityDrawerModalProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);

    // Auto-focus search input when opened & listen for Escape
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                inputRef.current?.focus();
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    const handleClose = () => {
        setSearchQuery("");
        onClose();
    };

    // Filter communities
    const filteredCommunities = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return joinedCommunities;
        return joinedCommunities.filter((c) =>
            c.name.toLowerCase().includes(query) ||
            (c.game && (typeof c.game === "string" ? c.game.toLowerCase().includes(query) : c.game.name.toLowerCase().includes(query)))
        );
    }, [joinedCommunities, searchQuery]);

    // Recent community list
    const recentCommunities = useMemo(() => {
        return recentIds
            .map((id) => joinedCommunities.find((c) => String(c.id) === id))
            .filter((c): c is CommunityData => !!c);
    }, [recentIds, joinedCommunities]);

    return (
        <AppModal
            isOpen={isOpen}
            onClose={handleClose}
            title={`${t('community.communitiesLabel', { defaultValue: 'Communities' })} (${joinedCommunities.length})`}
            maxWidth="2xl"
            overlayId="community-drawer-modal"
            overlayPriority={90}
            bodyClassName="px-5 py-4 space-y-5"
            footerClassName="justify-between px-5 py-3"
            footer={
                <>
                    <button
                        type="button"
                        onClick={() => {
                            handleClose();
                            navigate({ to: "/community" });
                        }}
                        className="text-xs font-bold text-primary hover:underline cursor-pointer flex items-center gap-1.5"
                    >
                        <span>{t('feed.manageCommunities', { defaultValue: 'Manage all communities' })}</span>
                        <ArrowRight weight="bold" className="w-3.5 h-3.5" />
                    </button>

                    <button
                        type="button"
                        onClick={handleClose}
                        className="px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-hover text-xs font-bold text-text cursor-pointer transition-colors"
                    >
                        {t('common.close', { defaultValue: 'Close' })}
                    </button>
                </>
            }
        >
            {/* Search Bar */}
            <SearchInput
                inputRef={inputRef}
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder={t('community.searchDrawerPlaceholder')}
                autoFocus
            />

            {/* Communities Grid / List Area */}
            <div className="flex flex-col gap-5">
                    {/* All Joined Feed Option */}
                    <div>
                        <button
                            type="button"
                            onClick={() => {
                                onSelectCommunity(null);
                                onClose();
                            }}
                            className={`w-full flex items-center justify-between p-3 rounded-[6px] transition-all cursor-pointer border ${
                                activeCommunityId === null
                                    ? "bg-primary/10 border-primary text-primary font-bold"
                                    : "bg-surface-hover/20 hover:bg-surface-hover/60 border-divider-secondary text-text"
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-xs text-primary ring-1 ring-divider-primary">
                                    <Users className="w-4 h-4" />
                                </div>
                                <div className="flex flex-col text-left">
                                    <span className="font-bold text-xs uppercase tracking-wide">
                                        {t('feed.generalFeed', { defaultValue: 'All Communities Feed' })}
                                    </span>
                                    <span className="text-[11px] text-text-faint">
                                        {t('feed.homeFeedSub', { defaultValue: 'Discussions & updates from your joined communities' })}
                                    </span>
                                </div>
                            </div>
                            {activeCommunityId === null && (
                                <Check weight="bold" className="w-4 h-4 text-primary mr-1 shrink-0" />
                            )}
                        </button>
                    </div>

                    {/* RECENT Communities Section (if no active search query and recents exist) */}
                    {!searchQuery && recentCommunities.length > 0 && (
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-text-faint">
                                <History weight="bold" className="w-3 h-3" />
                                <span>{t('common.recent', { defaultValue: 'Recent' })}</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {recentCommunities.map((c) => {
                                    const isSelected = String(c.id) === String(activeCommunityId);
                                    return (
                                        <button
                                            key={`recent-modal-${c.id}`}
                                            type="button"
                                            onClick={() => {
                                                onSelectCommunity(String(c.id));
                                                onClose();
                                            }}
                                            className={`flex items-center justify-between p-2.5 rounded-[6px] text-left transition-all cursor-pointer border ${
                                                isSelected
                                                    ? "bg-primary/10 border-primary text-primary font-bold"
                                                    : "bg-surface-hover/20 hover:bg-surface-hover/60 border-divider-secondary text-text"
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <img
                                                    src={c.logo}
                                                    alt={c.name}
                                                    className="w-6 h-6 rounded-full object-cover shrink-0 ring-1 ring-border/50"
                                                />
                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-xs font-bold truncate leading-tight">
                                                        {c.name}
                                                    </span>
                                                    {c.onlineCount ? (
                                                        <span className="text-[10px] text-emerald-400/90 font-medium">
                                                            {t('feed.onlineCount', { count: c.onlineCount.toLocaleString() })}
                                                        </span>
                                                    ) : c.membersCount ? (
                                                        <span className="text-[10px] text-text-faint">
                                                            {t('feed.membersCount', { count: c.membersCount.toLocaleString() })}
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </div>
                                            {isSelected && (
                                                <Check weight="bold" className="w-3.5 h-3.5 text-primary shrink-0 ml-2" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* ALL JOINED COMMUNITIES Grid */}
                    <div className="flex flex-col gap-2">
                        <div className="text-[10px] font-black uppercase tracking-wider text-text-faint">
                            {searchQuery
                                ? t('feed.searchResultsCount', { count: filteredCommunities.length })
                                : t('feed.allYourCommunities')}
                        </div>

                        {filteredCommunities.length === 0 ? (
                            <div className="py-8 text-center text-xs text-text-faint">
                                {t('feed.noMatchingCommunities')}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {filteredCommunities.map((c) => {
                                    const isSelected = String(c.id) === String(activeCommunityId);
                                    return (
                                        <button
                                            key={c.id}
                                            type="button"
                                            onClick={() => {
                                                onSelectCommunity(String(c.id));
                                                onClose();
                                            }}
                                            className={`flex items-center justify-between p-2.5 rounded-[6px] text-left transition-all cursor-pointer border ${
                                                isSelected
                                                    ? "bg-primary/10 border-primary text-primary font-bold"
                                                    : "bg-surface-hover/20 hover:bg-surface-hover/60 border-divider-secondary text-text"
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <img
                                                    src={c.logo}
                                                    alt={c.name}
                                                    className="w-6 h-6 rounded-full object-cover shrink-0 ring-1 ring-border/50"
                                                />
                                                <div className="flex flex-col min-w-0">
                                                    <span className="text-xs font-bold truncate leading-tight">
                                                        {c.name}
                                                    </span>
                                                    {c.onlineCount ? (
                                                        <span className="text-[10px] text-emerald-400/90 font-medium">
                                                            {t('feed.onlineCount', { count: c.onlineCount.toLocaleString() })}
                                                        </span>
                                                    ) : c.membersCount ? (
                                                        <span className="text-[10px] text-text-faint">
                                                            {t('feed.membersCount', { count: c.membersCount.toLocaleString() })}
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </div>
                                            {isSelected && (
                                                <Check weight="bold" className="w-3.5 h-3.5 text-primary shrink-0 ml-2" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
            </div>
        </AppModal>
    );
};
