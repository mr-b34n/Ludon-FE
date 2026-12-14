import { useTranslation } from "@/shared/hooks/useTranslate";
import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    UserAvatar,
    TabBar,
    SearchInput,
    Spinner,
    EmptyState,
    ErrorState,
    Badge,
    DropdownMenu,
    ConfirmDialog,
    type DropdownMenuItem,
} from "@/shared/components/ui";
import { UserCheck as faUserCheck, SpeakerSlash as faVolumeXmark, SpeakerHigh as faVolumeHigh, Prohibit as faBan, LockOpen as faUnlock, Crown as faCrown, Shield as faShieldHalved, User as faUser, Warning as faTriangleExclamation, CheckCircle as faCircleCheck, X as faXmark } from "@phosphor-icons/react";
import {
    useCommunityMembersQuery,
    usePendingMembersQuery,
    useMutedMembersQuery,
    useBannedMembersQuery,
    useProfilesListQuery,
    useMuteMemberMutation,
    useUnmuteMemberMutation,
    useBanMemberMutation,
    useUnbanMemberMutation,
    useKickMemberMutation,
    useApproveJoinRequestMutation,
    useRejectJoinRequestMutation,
    useChangeMemberRoleMutation,
} from "@/shared/api/useQueries";
import { communityMembersApi, extractMemberList } from "@/shared/api";
import type { CommunityMemberDto } from "@/shared/api/types";
import { mergeManagedMemberLists, useTimedToast } from "../../utils/communityHelpers";

export interface ManagedMemberItem {
    id: string;
    username: string;
    handle: string;
    avatar: string;
    role: "Owner" | "Moderator" | "Member";
    status: "Active" | "Muted" | "Banned" | "Pending";
    joinedDate: string;
    activitySummary: string;
    isOnline?: boolean;
}

interface CommunityManageMembersProps {
    communityId?: string;
    communityName: string;
    userRole?: "owner" | "admin" | "moderator" | "member";
    onViewProfile?: (userId: string) => void;
}

export const CommunityManageMembers = ({
    communityId,
    communityName,
    userRole = "owner",
    onViewProfile,
}: CommunityManageMembersProps) => {
    const { t, language } = useTranslation();
    const queryClient = useQueryClient();
    const dateLocale = language === "vi" ? "vi-VN" : "en-US";
    const isOwner = userRole === "owner" || userRole === "admin";
    const isModerator = userRole === "moderator";
    const isStaff = isOwner || isModerator;

    const [searchQuery, setSearchQuery] = useState("");
    const [inviteUsername, setInviteUsername] = useState("");
    const [isInviting, setIsInviting] = useState(false);
    const [filter, setFilter] = useState<"all" | "members" | "moderators" | "banned" | "muted" | "pending">("all");
    const [activeMenuMemberId, setActiveMenuMemberId] = useState<string | null>(null);
    const [pendingDemoteTarget, setPendingDemoteTarget] = useState<{ id: string; name: string } | null>(null);
    const { message: toastMessage, isError: toastIsError, showToast, clearToast } = useTimedToast(3500);
    const [ownerProtectedNotice, setOwnerProtectedNotice] = useState(false);
    const [localOverrides, setLocalOverrides] = useState<Record<string, Partial<ManagedMemberItem>>>({});

    // Real API Query & Mutations
    const {
        data: membersQueryData,
        isLoading: isLoadingMembers,
        isError: isErrorMembers,
        refetch: refetchMembers,
    } = useCommunityMembersQuery(communityId || "", {
        limit: 50,
    });
    const {
        data: pendingMembersData,
        isLoading: isLoadingPending,
        isError: isErrorPending,
        refetch: refetchPending,
    } = usePendingMembersQuery(
        communityId || "",
        { limit: 50 },
        { enabled: isStaff }
    );
    const {
        data: mutedMembersData,
        isLoading: isLoadingMuted,
        isError: isErrorMuted,
        refetch: refetchMuted,
    } = useMutedMembersQuery(
        communityId || "",
        { limit: 50 },
        { enabled: isStaff }
    );
    const {
        data: bannedMembersData,
        isLoading: isLoadingBanned,
        isError: isErrorBanned,
        refetch: refetchBanned,
    } = useBannedMembersQuery(
        communityId || "",
        { limit: 50 },
        { enabled: isStaff }
    );
    const { data: profilesData } = useProfilesListQuery();
    const muteMutation = useMuteMemberMutation();
    const unmuteMutation = useUnmuteMemberMutation();
    const banMutation = useBanMemberMutation();
    const unbanMutation = useUnbanMemberMutation();
    const kickMutation = useKickMemberMutation();
    const approveMutation = useApproveJoinRequestMutation();
    const rejectMutation = useRejectJoinRequestMutation();
    const roleMutation = useChangeMemberRoleMutation();

    const handleInviteMember = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = inviteUsername.trim().replace(/^@/, "");
        if (!communityId || !trimmed || isInviting) return;
        setIsInviting(true);
        try {
            await communityMembersApi.sendInvite(communityId, { username: trimmed });
            setInviteUsername("");
            await queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            showToast(t("hub.toastMemberInvited", { defaultValue: `Invited @${trimmed} to the community.` }));
        } catch (err) {
            const msg = err instanceof Error && err.message ? err.message : t("common.actionFailed", { defaultValue: "Failed to invite user." });
            showToast(msg, true);
        } finally {
            setIsInviting(false);
        }
    };

    const handleKickMember = async (id: string, name: string) => {
        if (!communityId) return;
        setActiveMenuMemberId(null);
        try {
            await kickMutation.mutateAsync({ communityId, memberId: id });
            await queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            showToast(t("hub.toastKickedMember", { defaultValue: `Removed ${name} from the community.` }));
        } catch {
            showToast(t("common.actionFailed", { defaultValue: "Action failed." }), true);
        }
    };

    const handlePendingDecision = async (id: string, approve: boolean, name: string) => {
        if (!communityId) return;
        setActiveMenuMemberId(null);
        try {
            if (approve) {
                await approveMutation.mutateAsync({ communityId, memberId: id });
            } else {
                await rejectMutation.mutateAsync({ communityId, memberId: id });
            }
            await queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
            showToast(
                approve
                    ? t("hub.toastApprovedMember", { defaultValue: `Approved ${name}.` })
                    : t("hub.toastRejectedMember", { defaultValue: `Rejected ${name}.` })
            );
        } catch {
            showToast(t("common.actionFailed", { defaultValue: "Action failed." }), true);
        }
    };

    const profilesMap = useMemo(() => {
        const map = new Map<string, { name?: string; username?: string; avatar?: string }>();
        if (!profilesData) return map;
        const rawProfiles = Array.isArray(profilesData)
            ? profilesData
            : (profilesData as { data?: unknown[]; items?: unknown[] })?.data ||
              (profilesData as { items?: unknown[] })?.items ||
              [];
        for (const p of rawProfiles as Record<string, unknown>[]) {
            const uid = String(p.id || p.userId || "");
            if (uid) {
                map.set(uid, {
                    name: String(p.displayName || p.name || p.username || ""),
                    username: String(p.username || p.name || ""),
                    avatar: String(p.avatarUrl || p.avatar || ""),
                });
            }
        }
        return map;
    }, [profilesData]);

    const apiMembers = useMemo<ManagedMemberItem[]>(() => {
        const activeList: CommunityMemberDto[] = extractMemberList(membersQueryData);
        const pendingList: CommunityMemberDto[] = extractMemberList(pendingMembersData);
        const mutedList: CommunityMemberDto[] = extractMemberList(mutedMembersData);
        const bannedList: CommunityMemberDto[] = extractMemberList(bannedMembersData);

        const combined = mergeManagedMemberLists({
            active: activeList,
            pending: pendingList,
            muted: mutedList,
            banned: bannedList,
        });

        return combined.map((m, idx) => {
            const roleLower = (m.role || "member").toLowerCase();
            const role: "Owner" | "Moderator" | "Member" =
                roleLower === "owner" ? "Owner" : roleLower === "moderator" ? "Moderator" : "Member";
            const statusLower = (m.status || "active").toLowerCase();
            const status: "Active" | "Muted" | "Banned" | "Pending" =
                statusLower === "muted" ? "Muted" : statusLower === "banned" ? "Banned" : statusLower === "pending" ? "Pending" : "Active";

            const uid = m.userId || String(idx);
            const profile = profilesMap.get(uid);

            const username = m.user?.name || m.user?.displayName || m.user?.username || profile?.name || t("hub.memberWithId", { id: uid.slice(0, 6) });
            const handle = m.user?.username ? `@${m.user.username}` : m.user?.name ? `@${m.user.name}` : profile?.username ? `@${profile.username}` : `@member_${uid.slice(0, 6)}`;
            const avatar = m.user?.avatarUrl || m.user?.avatar || profile?.avatar || "";
            const joinedDate = m.joinedAt ? new Date(m.joinedAt).toLocaleDateString(dateLocale) : "—";
            const activitySummary =
                status === "Muted" && m.mutedUntil
                    ? t("hub.mutedUntil", { time: new Date(m.mutedUntil).toLocaleString(dateLocale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) })
                    : status === "Muted"
                      ? t("hub.communitymanagemembers_47")
                      : status === "Banned"
                        ? t("hub.communitymanagemembers_44")
                        : status === "Pending"
                          ? t("hub.communitymanagemembers_45")
                          : t("hub.communitymanagemembers_46");

            return {
                id: uid,
                username,
                handle,
                avatar,
                role,
                status,
                joinedDate,
                activitySummary,
                isOnline: false,
            };
        });
    }, [membersQueryData, pendingMembersData, mutedMembersData, bannedMembersData, profilesMap, dateLocale, t]);

    // Merge API members with local optimistic updates
    const members = useMemo(() => {
        return apiMembers.map((m) => {
            if (localOverrides[m.id]) {
                return { ...m, ...localOverrides[m.id] };
            }
            return m;
        });
    }, [apiMembers, localOverrides]);

    const rollbackOverride = (id: string, prevOverride?: Partial<ManagedMemberItem>) => {
        setLocalOverrides((prev) => {
            const next = { ...prev };
            if (prevOverride) {
                next[id] = prevOverride;
            } else {
                delete next[id];
            }
            return next;
        });
    };

    // Action Handlers
    const handleToggleMute = async (id: string, currentStatus: string, name: string) => {
        const isMuted = currentStatus === "Muted";
        const newStatus = isMuted ? "Active" : "Muted";
        const prevOverride = localOverrides[id];
        setLocalOverrides((prev) => ({
            ...prev,
            [id]: {
                ...prev[id],
                status: newStatus,
                activitySummary: newStatus === "Muted" ? (t('hub.communitymanagemembers_47')) : (t('hub.communitymanagemembers_48')),
            },
        }));
        setActiveMenuMemberId(null);
        if (communityId) {
            try {
                if (isMuted) {
                    await unmuteMutation.mutateAsync({ communityId, memberId: id });
                } else {
                    await muteMutation.mutateAsync({
                        communityId,
                        memberId: id,
                        data: {
                            muteMinutes: 1440,
                        },
                    });
                }
                await queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
                rollbackOverride(id, undefined);
            } catch {
                rollbackOverride(id, prevOverride);
                showToast(t("common.actionFailed", { defaultValue: "Thao tác thất bại. Vui lòng kiểm tra quyền hạn hoặc thử lại." }), true);
                return;
            }
        }
        showToast(
            isMuted
                ? t("hub.toastUnmutedMember", { name })
                : t("hub.toastMutedMember", { name })
        );
    };

    const handleToggleBan = async (id: string, currentStatus: string, name: string) => {
        const isBanned = currentStatus === "Banned";
        const newStatus = isBanned ? "Active" : "Banned";
        const prevOverride = localOverrides[id];
        setLocalOverrides((prev) => ({
            ...prev,
            [id]: {
                ...prev[id],
                status: newStatus,
                activitySummary: newStatus === "Banned" ? (t('hub.communitymanagemembers_49')) : (t('hub.communitymanagemembers_50')),
            },
        }));
        setActiveMenuMemberId(null);
        if (communityId) {
            try {
                if (isBanned) {
                    await unbanMutation.mutateAsync({ communityId, memberId: id });
                } else {
                    await banMutation.mutateAsync({
                        communityId,
                        memberId: id,
                        data: {
                            reason: "Banned by moderation",
                            durationMinutes: 10080,
                        },
                    });
                }
                await queryClient.invalidateQueries({ queryKey: ["communities", communityId, "members"] });
                rollbackOverride(id, undefined);
            } catch {
                rollbackOverride(id, prevOverride);
                showToast(t("common.actionFailed", { defaultValue: "Thao tác thất bại. Vui lòng kiểm tra quyền hạn hoặc thử lại." }), true);
                return;
            }
        }
        showToast(
            isBanned
                ? t("hub.toastUnbannedMember", { name })
                : t("hub.toastBannedMember", { name })
        );
    };

    const handlePromoteToModerator = async (id: string, name: string) => {
        if (!isOwner) return;
        const prevOverride = localOverrides[id];
        setLocalOverrides((prev) => ({
            ...prev,
            [id]: { ...prev[id], role: "Moderator" as const },
        }));
        setActiveMenuMemberId(null);
        if (communityId) {
            try {
                await roleMutation.mutateAsync({ communityId, memberId: id, role: "moderator" });
            } catch {
                rollbackOverride(id, prevOverride);
                showToast(t("hub.toastPromoteModFailed", { defaultValue: "Không thể thăng cấp thành viên này." }), true);
                return;
            }
        }
        showToast(t("hub.toastPromotedMod", { name }));
    };

    const handleRemoveModerator = (id: string, name: string) => {
        if (!isOwner) return;
        setActiveMenuMemberId(null);
        setPendingDemoteTarget({ id, name });
    };

    const handleConfirmRemoveModerator = async () => {
        if (!isOwner || !pendingDemoteTarget) return;
        const { id, name } = pendingDemoteTarget;
        setPendingDemoteTarget(null);
        const prevOverride = localOverrides[id];
        setLocalOverrides((prev) => ({
            ...prev,
            [id]: { ...prev[id], role: "Member" as const },
        }));
        if (communityId) {
            try {
                await roleMutation.mutateAsync({ communityId, memberId: id, role: "member" });
            } catch {
                rollbackOverride(id, prevOverride);
                showToast(t("hub.toastDemoteModFailed", { defaultValue: `Không thể gỡ quyền điều hành của ${name}.`, name }), true);
                return;
            }
        }
        showToast(t("hub.toastDemotedMember", { name }));
    };

    // Filter and Search
    const filteredMembers = useMemo(() => {
        return members.filter((m) => {
            if (filter === "members" && m.role !== "Member") return false;
            if (filter === "moderators" && (m.role !== "Moderator" && m.role !== "Owner")) return false;
            if (filter === "banned" && m.status !== "Banned") return false;
            if (filter === "muted" && m.status !== "Muted") return false;
            if (filter === "pending" && m.status !== "Pending") return false;

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                return m.username.toLowerCase().includes(q) || m.handle.toLowerCase().includes(q);
            }
            return true;
        });
    }, [members, filter, searchQuery]);

    const counts = useMemo(() => {
        return {
            all: members.length,
            members: members.filter((m) => m.role === "Member").length,
            moderators: members.filter((m) => m.role === "Moderator" || m.role === "Owner").length,
            banned: members.filter((m) => m.status === "Banned").length,
            muted: members.filter((m) => m.status === "Muted").length,
            pending: members.filter((m) => m.status === "Pending").length,
        };
    }, [members]);

    // Member view restriction
    if (!isOwner && !isModerator) {
        return (
            <EmptyState
                variant="inner"
                icon={<FontAwesomeIcon icon={faShieldHalved} />}
                title={t('hub.communitymanagemembers_51')}
                description={t('hub.communitymanagemembers_52')}
            />
        );
    }

    const buildMemberMenuItems = (member: ManagedMemberItem): DropdownMenuItem[] => {
        const items: DropdownMenuItem[] = [
            {
                id: "view-profile",
                label: t('hub.communitymanagemembers_67'),
                icon: <FontAwesomeIcon icon={faUser} className="text-xs text-text-faint w-4" />,
                onClick: () => {
                    if (onViewProfile) onViewProfile(member.id);
                },
            },
        ];

        if (member.role === "Owner") {
            items.push({
                id: "owner-protected",
                label: t('hub.communitymanagemembers_68'),
                icon: <FontAwesomeIcon icon={faCrown} className="text-xs text-amber-500 w-4" />,
                onClick: () => setOwnerProtectedNotice(true),
                dividerBefore: true,
            });
        } else if (member.role === "Moderator") {
            if (isOwner) {
                items.push(
                    {
                        id: "remove-mod",
                        label: t('hub.communitymanagemembers_69'),
                        icon: <FontAwesomeIcon icon={faShieldHalved} className="text-xs w-4" />,
                        tone: "danger",
                        dividerBefore: true,
                        onClick: () => handleRemoveModerator(member.id, member.username),
                    },
                    {
                        id: "toggle-mute",
                        label: member.status === "Muted" ? t('hub.communitymanagemembers_70') : t('hub.communitymanagemembers_71'),
                        icon: <FontAwesomeIcon icon={member.status === "Muted" ? faVolumeHigh : faVolumeXmark} className="text-xs text-amber-500 w-4" />,
                        onClick: () => void handleToggleMute(member.id, member.status, member.username),
                    },
                    {
                        id: "toggle-ban",
                        label: member.status === "Banned" ? t('hub.communitymanagemembers_72') : t('hub.communitymanagemembers_73'),
                        icon: <FontAwesomeIcon icon={member.status === "Banned" ? faUnlock : faBan} className="text-xs w-4" />,
                        tone: "danger",
                        onClick: () => void handleToggleBan(member.id, member.status, member.username),
                    }
                );
            } else {
                items.push({
                    id: "mod-protected",
                    label: t('hub.communitymanagemembers_74'),
                    icon: <FontAwesomeIcon icon={faShieldHalved} className="text-[10px] text-primary" />,
                    disabled: true,
                    dividerBefore: true,
                    onClick: () => {},
                });
            }
        } else if (member.status === "Pending") {
            items.push(
                {
                    id: "approve-pending",
                    label: t("hub.approveJoinRequest", { defaultValue: "Approve request" }),
                    icon: <FontAwesomeIcon icon={faUserCheck} className="text-xs text-emerald-500 w-4" />,
                    dividerBefore: true,
                    onClick: () => void handlePendingDecision(member.id, true, member.username),
                },
                {
                    id: "reject-pending",
                    label: t("hub.rejectJoinRequest", { defaultValue: "Reject request" }),
                    icon: <FontAwesomeIcon icon={faXmark} className="text-xs w-4" />,
                    tone: "danger",
                    onClick: () => void handlePendingDecision(member.id, false, member.username),
                }
            );
        } else {
            if (isOwner) {
                items.push({
                    id: "promote-mod",
                    label: t('hub.communitymanagemembers_75'),
                    icon: <FontAwesomeIcon icon={faShieldHalved} className="text-xs w-4" />,
                    tone: "primary",
                    dividerBefore: true,
                    onClick: () => void handlePromoteToModerator(member.id, member.username),
                });
            }
            items.push(
                {
                    id: "toggle-mute",
                    label: member.status === "Muted" ? t('hub.communitymanagemembers_76') : t('hub.communitymanagemembers_77'),
                    icon: <FontAwesomeIcon icon={member.status === "Muted" ? faVolumeHigh : faVolumeXmark} className="text-xs text-amber-500 w-4" />,
                    dividerBefore: !isOwner,
                    onClick: () => void handleToggleMute(member.id, member.status, member.username),
                },
                {
                    id: "kick-member",
                    label: t("hub.kickMember", { defaultValue: "Kick member" }),
                    icon: <FontAwesomeIcon icon={faXmark} className="text-xs text-orange-500 w-4" />,
                    onClick: () => void handleKickMember(member.id, member.username),
                },
                {
                    id: "toggle-ban",
                    label: member.status === "Banned" ? t('hub.communitymanagemembers_78') : t('hub.communitymanagemembers_79'),
                    icon: <FontAwesomeIcon icon={member.status === "Banned" ? faUnlock : faBan} className="text-xs w-4" />,
                    tone: "danger",
                    onClick: () => void handleToggleBan(member.id, member.status, member.username),
                }
            );
        }

        return items;
    };

    return (
        <div className="w-full flex flex-col gap-5 animate-fade-in text-text select-none">
            {/* Toast Feedback */}
            {toastMessage && (
                <div
                    className={`p-3 border rounded-xl text-xs font-semibold flex items-center justify-between shadow-xs ${
                        toastIsError
                            ? "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                            : "bg-primary/10 border-primary/30 text-primary"
                    }`}
                >
                    <div className="flex items-center gap-2">
                        <FontAwesomeIcon icon={toastIsError ? faTriangleExclamation : faCircleCheck} className="text-sm" />
                        <span>{toastMessage}</span>
                    </div>
                    <button
                        type="button"
                        onClick={clearToast}
                        className="text-text-muted hover:text-text cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>
            )}

            {/* Owner Protected Safety Notice */}
            {ownerProtectedNotice && (
                <div className="p-3.5 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-xs text-amber-700 dark:text-amber-300 flex items-start justify-between gap-3 animate-fade-in">
                    <div className="flex items-start gap-2.5">
                        <FontAwesomeIcon icon={faTriangleExclamation} className="text-amber-600 dark:text-amber-400 mt-0.5 text-xs shrink-0" />
                        <div>
                            <span className="font-bold block">
                                {t('hub.communitymanagemembers_53')}
                            </span>
                            <span className="text-[11px] opacity-85 leading-relaxed mt-0.5 block">
                                {t('hub.communitymanagemembers_54')}
                            </span>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setOwnerProtectedNotice(false)}
                        className="text-amber-600 dark:text-amber-400 hover:opacity-80 cursor-pointer text-xs"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>
            )}

            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
                <div>
                    <h2 className="text-lg font-extrabold text-text">
                        {t("hub.manageMembersTitle")}
                    </h2>
                    <p className="text-xs text-text-muted mt-0.5">
                        {t("hub.manageMembersDesc", { name: communityName })}
                    </p>
                </div>

                {/* Search members... */}
                <SearchInput
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder={t('hub.communitymanagemembers_55')}
                    ariaLabel={t('hub.communitymanagemembers_55')}
                    className="w-full sm:w-64"
                    inputClassName="py-1.5 text-xs"
                />
            </div>

            {/* INVITE MEMBER BAR (Supports invite_only & direct staff invites) */}
            <form onSubmit={(e) => void handleInviteMember(e)} className="flex items-center gap-2">
                <input
                    type="text"
                    value={inviteUsername}
                    onChange={(e) => setInviteUsername(e.target.value)}
                    placeholder={t("hub.inviteByUsernamePlaceholder", { defaultValue: "Invite member by @username..." })}
                    className="flex-1 max-w-xs h-9 px-3 bg-surface-inner border border-border/60 rounded-xl text-xs text-text placeholder:text-text-faint focus:outline-none focus:border-primary/70 transition-colors"
                />
                <button
                    type="submit"
                    disabled={isInviting || !inviteUsername.trim()}
                    className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                    {isInviting && <Spinner size="xs" />}
                    <span>{t("hub.inviteMember", { defaultValue: "Invite" })}</span>
                </button>
            </form>

            {/* FILTERS BAR */}
            <TabBar<"all" | "members" | "moderators" | "muted" | "banned" | "pending">
                items={[
                    { id: "all", label: t('hub.communitymanagemembers_56'), badge: counts.all },
                    { id: "members", label: t('hub.communitymanagemembers_57'), badge: counts.members },
                    {
                        id: "moderators",
                        label: t('hub.communitymanagemembers_58'),
                        badge: counts.moderators,
                        icon: <FontAwesomeIcon icon={faShieldHalved} className="text-[11px] text-primary" />,
                    },
                    {
                        id: "muted",
                        label: t('hub.communitymanagemembers_59'),
                        badge: counts.muted,
                        icon: <FontAwesomeIcon icon={faVolumeXmark} className="text-[11px] text-amber-500" />,
                    },
                    {
                        id: "banned",
                        label: t('hub.communitymanagemembers_60'),
                        badge: counts.banned,
                        icon: <FontAwesomeIcon icon={faBan} className="text-[11px] text-rose-500" />,
                    },
                    {
                        id: "pending",
                        label: t('hub.communitymanagemembers_61'),
                        badge: counts.pending,
                        icon: <FontAwesomeIcon icon={faUserCheck} className="text-[11px] text-amber-500" />,
                        badgeDot: counts.pending > 0,
                    },
                ]}
                value={filter}
                onChange={(nextFilter) => {
                    setFilter(nextFilter);
                    if (nextFilter === "muted") void refetchMuted();
                    else if (nextFilter === "banned") void refetchBanned();
                    else if (nextFilter === "pending") void refetchPending();
                }}
                ariaLabel={t("hub.manageMembersTitle")}
                variant="segmented"
                layout="scroll"
                size="sm"
                className="w-fit self-start"
            />

            {/* MEMBER TABLE / LIST */}
            <div className={`w-full overflow-x-auto rounded-2xl border border-border/60 bg-surface-inner/40 ${activeMenuMemberId ? "pb-36" : ""}`}>
                <table className="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr className="border-b border-border/50 text-[11px] font-semibold text-text-muted bg-surface-inner/60">
                            <th className="py-3 pl-4 pr-3">{t('hub.communitymanagemembers_62')}</th>
                            <th className="py-3 pr-3">{t('hub.communitymanagemembers_63')}</th>
                            <th className="py-3 pr-3">{t('hub.communitymanagemembers_64')}</th>
                            <th className="py-3 pr-3 hidden md:table-cell">{t('hub.communitymanagemembers_65')}</th>
                            <th className="py-3 pr-3 hidden sm:table-cell">{t('hub.communitymanagemembers_66')}</th>
                            <th className="py-3 pr-4 text-right">•••</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border/40">
                        {filteredMembers.map((member, idx) => {
                            const isMenuOpen = activeMenuMemberId === member.id;

                            return (
                                <tr
                                    key={`${member.id}-${idx}`}
                                    className="hover:bg-surface-hover/50 transition-colors group"
                                >
                                    {/* Avatar & Username */}
                                    <td className="py-3 pl-4 pr-3 min-w-[180px]">
                                        <div className="flex items-center gap-3">
                                            <UserAvatar
                                                src={member.avatar}
                                                name={member.username || member.handle}
                                                className="w-9 h-9"
                                                textClassName="text-xs"
                                                status={member.isOnline ? "online" : undefined}
                                            />
                                            <div className="flex flex-col min-w-0">
                                                <span className="font-semibold text-text truncate group-hover:text-primary transition-colors">
                                                    {member.username}
                                                </span>
                                                <span className="text-[11px] text-text-faint truncate">
                                                    {member.handle}
                                                </span>
                                            </div>
                                        </div>
                                    </td>

                                    {/* Role */}
                                    <td className="py-3 pr-3 whitespace-nowrap">
                                        <Badge
                                            variant={
                                                member.role === "Owner"
                                                    ? "gold"
                                                    : member.role === "Moderator"
                                                      ? "primary"
                                                      : "neutral"
                                            }
                                            icon={
                                                member.role === "Owner" ? (
                                                    <FontAwesomeIcon icon={faCrown} className="text-[9px]" />
                                                ) : member.role === "Moderator" ? (
                                                    <FontAwesomeIcon icon={faShieldHalved} className="text-[9px]" />
                                                ) : undefined
                                            }
                                        >
                                            {member.role === "Owner"
                                                ? t("hub.roleOwner")
                                                : member.role === "Moderator"
                                                ? t("hub.communitymanagemoderation_122")
                                                : t("hub.communitymanagemembers_43")}
                                        </Badge>
                                    </td>

                                    {/* Status */}
                                    <td className="py-3 pr-3 whitespace-nowrap">
                                        <Badge
                                            dot
                                            variant={
                                                member.status === "Active"
                                                    ? "success"
                                                    : member.status === "Muted"
                                                      ? "warning"
                                                      : member.status === "Banned"
                                                        ? "danger"
                                                        : "neutral"
                                            }
                                        >
                                            {member.status === "Active"
                                                ? t("hub.statusActive")
                                                : member.status === "Muted"
                                                ? t("hub.communitymanagemembers_59")
                                                : member.status === "Banned"
                                                ? t("hub.communitymanagemembers_60")
                                                : t("hub.communitymanagemembers_61")}
                                        </Badge>
                                    </td>

                                    {/* Joined */}
                                    <td className="py-3 pr-3 text-text-faint text-[11px] whitespace-nowrap hidden md:table-cell tabular-nums">
                                        {member.joinedDate}
                                    </td>

                                    {/* Activity */}
                                    <td className="py-3 pr-3 text-text-muted text-[11px] whitespace-nowrap hidden sm:table-cell">
                                        {member.activitySummary}
                                    </td>

                                    {/* Contextual Action Menu (...) */}
                                    <td className="py-3 pr-4 text-right relative">
                                        <DropdownMenu
                                            items={buildMemberMenuItems(member)}
                                            triggerVariant="vertical"
                                            open={isMenuOpen}
                                            onOpenChange={(open) =>
                                                setActiveMenuMemberId(open ? member.id : null)
                                            }
                                            triggerClassName="w-8 h-8 rounded-lg hover:bg-surface border border-transparent hover:border-border/60"
                                            menuClassName="w-52"
                                        />
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>

                {(isLoadingMembers ||
                    (filter === "muted" && isLoadingMuted) ||
                    (filter === "banned" && isLoadingBanned) ||
                    (filter === "pending" && isLoadingPending)) && (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-text-faint">
                        <Spinner size="md" className="text-primary" />
                        <span className="text-xs">{t('hub.communitymanagemembers_80')}</span>
                    </div>
                )}

                {!(isLoadingMembers ||
                    (filter === "muted" && isLoadingMuted) ||
                    (filter === "banned" && isLoadingBanned) ||
                    (filter === "pending" && isLoadingPending)) &&
                    ((filter === "muted" && isErrorMuted) ||
                    (filter === "banned" && isErrorBanned) ||
                    (filter === "pending" && isErrorPending) ||
                    (filter !== "muted" && filter !== "banned" && filter !== "pending" && isErrorMembers)) && (
                    <ErrorState
                        variant="plain"
                        message={t("community.membersLoadError", { defaultValue: "Không thể tải danh sách thành viên." })}
                        onRetry={() => {
                            if (filter === "muted") void refetchMuted();
                            else if (filter === "banned") void refetchBanned();
                            else if (filter === "pending") void refetchPending();
                            else void refetchMembers();
                        }}
                        retryLabel={t("common.retry", { defaultValue: "Thử lại" })}
                        className="py-12"
                    />
                )}

                {!(isLoadingMembers ||
                    (filter === "muted" && isLoadingMuted) ||
                    (filter === "banned" && isLoadingBanned) ||
                    (filter === "pending" && isLoadingPending)) &&
                    !((filter === "muted" && isErrorMuted) ||
                    (filter === "banned" && isErrorBanned) ||
                    (filter === "pending" && isErrorPending) ||
                    (filter !== "muted" && filter !== "banned" && filter !== "pending" && isErrorMembers)) &&
                    filteredMembers.length === 0 && (
                    <EmptyState
                        variant="plain"
                        icon={<FontAwesomeIcon icon={faUser} className="text-xl" />}
                        title={t('hub.communitymanagemembers_81')}
                        className="py-12"
                    />
                )}
            </div>

            <ConfirmDialog
                isOpen={pendingDemoteTarget !== null}
                onClose={() => setPendingDemoteTarget(null)}
                onConfirm={() => void handleConfirmRemoveModerator()}
                title={t('hub.communitymanagemembers_69')}
                description={
                    pendingDemoteTarget
                        ? t("hub.confirmRemoveMod", { name: pendingDemoteTarget.name })
                        : undefined
                }
                confirmLabel={t('hub.communitymanagemembers_69')}
                cancelLabel={t("common.cancel", { defaultValue: "Hủy" })}
                variant="danger"
                isLoading={roleMutation.isPending}
            />
        </div>
    );
};
