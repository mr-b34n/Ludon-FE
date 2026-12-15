import { useState, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AppIcon } from "@/shared/components/ui/Icon";
import { Badge, EmptyState, SearchInput, Skeleton } from "@/shared/components/ui";
import { Users, MagnifyingGlass, Check } from "@phosphor-icons/react";
import type { CommunityReputation } from "../../types";
import type { CommunityDto } from "@/shared/api/types";
import { DEFAULT_BG } from "@/shared/constants/images";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";

interface CommunitiesTabProps {
    reputations?: CommunityReputation[];
    communities?: CommunityDto[];
    isLoading?: boolean;
    isOwnProfile?: boolean;
    t?: TranslateFn;
}

export const CommunitiesTab = ({
    reputations = [],
    communities = [],
    isLoading = false,
    isOwnProfile = true,
    t: propT,
}: CommunitiesTabProps) => {
    const { t: hookT } = useTranslation();
    const t = propT || hookT;
    const navigate = useNavigate();

    const [searchQuery, setSearchQuery] = useState("");
    const [failedBanners, setFailedBanners] = useState<Record<string, boolean>>({});
    const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});

    const displayItems = useMemo(() => {
        return communities.length > 0
            ? communities.map((c) => {
                  const membersCount = c.members || c.membersCount || 0;
                  return {
                      id: c.id,
                      name: c.name,
                      icon: c.logo ? c.logo : "🎮",
                      banner: c.backdrop || c.banner || DEFAULT_BG,
                      members: membersCount,
                      online: typeof (c as { onlineNow?: number }).onlineNow === "number" ? (c as { onlineNow?: number }).onlineNow! : 0,
                      tier: c.category || t("profile.defaultCommunityTier"),
                      role: (c as { role?: string }).role?.toUpperCase() === "ADMIN" ? "ADMIN" : "MEMBER",
                      joined: isOwnProfile || Boolean((c as { joined?: boolean }).joined),
                  };
              })
            : reputations.map((rep) => {
                  const count = rep.postCount || 0;
                  return {
                      id: rep.id,
                      name: rep.name,
                      icon: rep.icon,
                      banner: DEFAULT_BG,
                      members: count,
                      online: 0,
                      tier: rep.tier,
                      role: "MEMBER",
                      joined: isOwnProfile,
                  };
              });
    }, [communities, reputations, isOwnProfile, t]);

    const filteredItems = useMemo(() => {
        if (!searchQuery.trim()) return displayItems;
        const query = searchQuery.toLowerCase().trim();
        return displayItems.filter(
            (item) =>
                item.name.toLowerCase().includes(query) ||
                item.tier.toLowerCase().includes(query)
        );
    }, [displayItems, searchQuery]);

    return (
        <div className="flex flex-col gap-4 w-full animate-fade-in">
            {/* Search Bar */}
            {displayItems.length > 0 && (
                <SearchInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder={t("profile.searchCommunitiesPlaceholder")}
                    className="w-full sm:w-72 bg-surface"
                />
            )}

            {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex flex-col rounded-2xl bg-surface overflow-hidden">
                            <Skeleton step={0} className="h-20 w-full rounded-none" />
                            <div className="p-4 pt-0 relative flex flex-col">
                                <Skeleton step={1} className="w-12 h-12 rounded-xl ring-4 ring-surface -mt-6 mb-2.5 shrink-0" />
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                                        <Skeleton step={2} className="h-4 w-36 max-w-full rounded-md" />
                                        <div className="flex items-center gap-2.5">
                                            <Skeleton step={3} className="h-3 w-16 rounded" />
                                            <Skeleton step={4} className="h-3 w-14 rounded" />
                                        </div>
                                    </div>
                                    <Skeleton step={5} className="h-7 w-16 rounded-full shrink-0" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : displayItems.length === 0 ? (
                <EmptyState
                    icon={<AppIcon icon={Users} />}
                    iconClassName="bg-surface-inner text-text-faint"
                    title={t("profile.empty.communitiesTitle")}
                    description={t("profile.empty.communitiesDesc")}
                />
            ) : filteredItems.length === 0 ? (
                <EmptyState
                    icon={<AppIcon icon={MagnifyingGlass} />}
                    iconClassName="w-12 h-12 bg-surface-inner text-text-faint text-xl"
                    title={t("profile.noCommunitiesMatchedTitle")}
                    description={t("profile.noCommunitiesMatchedDesc", { query: searchQuery })}
                    className="p-10"
                />
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredItems.map((item) => (
                        <div
                            key={item.id}
                            onClick={() =>
                                navigate({ to: "/community/$communityId", params: { communityId: String(item.id) } })
                            }
                            className="flex flex-col rounded-2xl bg-surface hover:bg-surface-hover/40 overflow-hidden group transition-colors cursor-pointer"
                        >
                            {/* Atmospheric Mini Banner */}
                            <div className="h-20 w-full relative overflow-hidden bg-surface-inner">
                                <img
                                    src={failedBanners[String(item.id)] ? DEFAULT_BG : item.banner}
                                    alt={item.name}
                                    onError={() =>
                                        setFailedBanners((prev) => ({ ...prev, [String(item.id)]: true }))
                                    }
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />

                                {item.role === "ADMIN" && (
                                    <Badge
                                        variant="gold"
                                        size="xs"
                                        uppercase
                                        className="absolute top-2.5 right-2.5 backdrop-blur-sm"
                                    >
                                        {t("profile.communityRoleAdmin")}
                                    </Badge>
                                )}
                            </div>

                            <div className="p-4 pt-0 relative flex flex-col flex-1">
                                <div className="w-12 h-12 rounded-xl bg-surface-inner ring-4 ring-surface -mt-6 mb-2.5 flex items-center justify-center overflow-hidden z-10 shrink-0">
                                    {typeof item.icon === "string" && item.icon.startsWith("http") && !failedLogos[String(item.id)] ? (
                                        <img
                                            src={item.icon}
                                            alt={item.name}
                                            onError={() =>
                                                setFailedLogos((prev) => ({ ...prev, [String(item.id)]: true }))
                                            }
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <span className="text-xl">{typeof item.icon === "string" && !item.icon.startsWith("http") ? item.icon : "🎮"}</span>
                                    )}
                                </div>

                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex flex-col min-w-0">
                                        <h4 className="font-bold text-text text-sm truncate group-hover:text-primary transition-colors">
                                            {item.name}
                                        </h4>
                                        <div className="flex items-center gap-2.5 text-xs text-text-muted mt-1 tabular-nums">
                                            <span className="truncate">
                                                {t("profile.communityMembersCount", {
                                                    count:
                                                        typeof item.members === "number"
                                                            ? item.members.toLocaleString()
                                                            : item.members,
                                                })}
                                            </span>
                                            <span className="inline-flex items-center gap-1.5 truncate">
                                                <span className="w-1.5 h-1.5 rounded-full bg-success-500 shrink-0" />
                                                {t("profile.communityOnlineCount", {
                                                    count: item.online.toLocaleString(),
                                                })}
                                            </span>
                                        </div>
                                    </div>

                                    {item.joined && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                navigate({
                                                    to: "/community/$communityId",
                                                    params: { communityId: String(item.id) },
                                                });
                                            }}
                                            className="shrink-0 px-3 py-1.5 rounded-xl bg-primary-soft text-primary text-xs font-bold hover:bg-primary hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                                        >
                                            <AppIcon icon={Check} className="text-[11px]" />
                                            <span>{t("profile.joinedBadge")}</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
