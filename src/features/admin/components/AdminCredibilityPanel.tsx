import React, { useEffect, useRef, useState } from "react";
import {
    CheckCircle,
    Medal,
    ShieldCheck,
    ShieldWarning,
    Trash,
    WarningCircle,
    X,
} from "@phosphor-icons/react";
import { AppIcon } from "@/shared/components/ui/Icon";
import {
    Badge,
    EmptyState,
    Spinner,
    TabBar,
} from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { profilesApi } from "@/shared/api";
import type { UserProfileDto } from "@/shared/api/types";
import {
    useBrigadeIncidentsQuery,
    useGrantBadgeAdminMutation,
    useResolveBrigadeIncidentMutation,
    useRevokeBadgeAdminMutation,
} from "@/shared/api/useQueries";
import type {
    BrigadeResolutionVerdict,
    BrigadeShieldIncidentDto,
    BrigadeShieldStatus,
} from "@/shared/api/types/credibility.types";
import {
    getBadgeToken,
    MANUAL_BADGE_IDS,
    type ManualBadgeId,
} from "@/shared/constants/credibilityRanks";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import { toast } from "@/shared/store/useToastStore";
import { cn } from "@/shared/utils/cn";
import {
    ADMIN_TABLE_CLASS,
    ADMIN_TD_CLASS,
    ADMIN_TH_CLASS,
    ADMIN_THEAD_CLASS,
    ADMIN_TR_CLASS,
    AdminStatusDot,
    AdminTableFrame,
} from "./AdminTablePrimitives";

export interface AdminCredibilityPanelProps {
    users?: Array<{ id: string; email: string; role: string }>;
    /** Fail-closed: manual institutional badge grant/revoke is ADMIN-only on backend. */
    isAdmin?: boolean;
}

type IncidentStatusFilter = "all" | BrigadeShieldStatus;

interface SelectedBadgeUser {
    id: string;
    username: string;
    name?: string;
}

function formatShortId(value: string): string {
    if (value.length <= 14) return value;
    return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

export function AdminCredibilityPanel({
    isAdmin = false,
}: AdminCredibilityPanelProps) {
    const { t, language } = useTranslation();

    const [statusFilter, setStatusFilter] = useState<IncidentStatusFilter>("open");
    const [reviewingIncident, setReviewingIncident] =
        useState<BrigadeShieldIncidentDto | null>(null);
    const [verdictChoice, setVerdictChoice] =
        useState<BrigadeResolutionVerdict>("brigade_confirmed");
    const [resolutionNote, setResolutionNote] = useState("");
    const [resolvingIncidentId, setResolvingIncidentId] = useState<string | null>(null);

    // Institutional Badge @username combobox state
    const [userQuery, setUserQuery] = useState("");
    const debouncedUserQuery = useDebounce(userQuery, 200);
    const [selectedUser, setSelectedUser] = useState<SelectedBadgeUser | null>(null);
    const [suggestions, setSuggestions] = useState<UserProfileDto[]>([]);
    const [searchingUsers, setSearchingUsers] = useState(false);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const comboboxRef = useRef<HTMLDivElement | null>(null);

    const [selectedBadgeId, setSelectedBadgeId] = useState<ManualBadgeId>("verified_creator");
    const [badgeNote, setBadgeNote] = useState("");
    const [resolvingUser, setResolvingUser] = useState(false);
    const [panelNotice, setPanelNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

    const {
        data: incidentsData,
        isLoading: loadingIncidents,
        isFetching: fetchingIncidents = false,
        isError: incidentsError,
        refetch: refetchIncidents,
    } = useBrigadeIncidentsQuery({
        status: statusFilter === "all" ? undefined : statusFilter,
        limit: 20,
    });

    const resolveIncidentMutation = useResolveBrigadeIncidentMutation();
    const grantBadgeMutation = useGrantBadgeAdminMutation();
    const revokeBadgeMutation = useRevokeBadgeAdminMutation();

    const incidents = incidentsData?.data ?? [];

    // Close combobox dropdown on outside click
    useEffect(() => {
        if (!dropdownOpen) return;
        const onPointerDown = (e: MouseEvent) => {
            if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener("mousedown", onPointerDown);
        return () => document.removeEventListener("mousedown", onPointerDown);
    }, [dropdownOpen]);

    // Live @username search for badge assignment
    useEffect(() => {
        if (!isAdmin || selectedUser) {
            return;
        }
        const clean = debouncedUserQuery.trim().replace(/^@+/, "");
        if (!clean) {
            return;
        }
        let cancelled = false;
        void Promise.resolve()
            .then(() => {
                if (cancelled) return null;
                setSearchingUsers(true);
                return profilesApi.search(clean, 1, 8);
            })
            .then((list) => {
                if (cancelled || list === null) return;
                setSuggestions(Array.isArray(list) ? list : []);
            })
            .catch(() => {
                if (!cancelled) setSuggestions([]);
            })
            .finally(() => {
                if (!cancelled) setSearchingUsers(false);
            });
        return () => {
            cancelled = true;
        };
    }, [isAdmin, debouncedUserQuery, selectedUser]);

    const openReviewModal = (incident: BrigadeShieldIncidentDto) => {
        setReviewingIncident(incident);
        setVerdictChoice("brigade_confirmed");
        setResolutionNote("");
    };

    const handleConfirmReview = async () => {
        if (!reviewingIncident) return;
        const targetId = reviewingIncident.id;
        setResolvingIncidentId(targetId);
        setPanelNotice(null);
        try {
            const note = resolutionNote.trim();
            await resolveIncidentMutation.mutateAsync({
                id: targetId,
                data: {
                    verdict: verdictChoice,
                    ...(note ? { note } : {}),
                },
            });
            const successText = t("admin.credibility.brigadeResolved", {
                defaultValue: "Brigade Shield incident updated.",
            });
            setPanelNotice({ type: "ok", text: successText });
            toast.success(successText);
            setReviewingIncident(null);
            setResolutionNote("");
        } catch (err) {
            const errText =
                err instanceof Error && err.message
                    ? err.message
                    : t("admin.credibility.brigadeResolveError", {
                          defaultValue: "Failed to resolve Brigade Shield incident.",
                      });
            setPanelNotice({ type: "err", text: errText });
            toast.error(errText);
        } finally {
            setResolvingIncidentId(null);
        }
    };

    const resolveTargetUserId = async (): Promise<string | null> => {
        if (selectedUser) return selectedUser.id;
        const clean = userQuery.trim().replace(/^@+/, "");
        if (!clean) return null;
        setResolvingUser(true);
        try {
            const profile = await profilesApi.getByUsername(clean);
            if (!profile?.id) {
                throw new Error("not found");
            }
            setSelectedUser({
                id: profile.id,
                username: profile.username || clean,
                name: profile.name,
            });
            setUserQuery("");
            setDropdownOpen(false);
            return profile.id;
        } catch {
            const errText = t("admin.credibility.userNotFound", {
                defaultValue: "Could not find a user with that username.",
            });
            setPanelNotice({ type: "err", text: errText });
            toast.error(errText);
            return null;
        } finally {
            setResolvingUser(false);
        }
    };

    const handleGrantBadge = async (e: React.FormEvent) => {
        e.preventDefault();
        setPanelNotice(null);
        const userId = await resolveTargetUserId();
        if (!userId) return;
        try {
            await grantBadgeMutation.mutateAsync({
                userId,
                badgeId: selectedBadgeId,
                ...(badgeNote.trim() ? { note: badgeNote.trim() } : {}),
            });
            const successText = t("admin.credibility.badgeGranted", {
                defaultValue: "Institutional badge granted.",
            });
            setPanelNotice({ type: "ok", text: successText });
            toast.success(successText);
            setBadgeNote("");
        } catch (err) {
            const errText =
                err instanceof Error && err.message
                    ? err.message
                    : t("admin.credibility.badgeActionError", {
                          defaultValue: "Badge update failed.",
                      });
            setPanelNotice({ type: "err", text: errText });
            toast.error(errText);
        }
    };

    const handleRevokeBadge = async () => {
        setPanelNotice(null);
        const userId = await resolveTargetUserId();
        if (!userId) return;
        try {
            await revokeBadgeMutation.mutateAsync({
                userId,
                badgeId: selectedBadgeId,
            });
            const successText = t("admin.credibility.badgeRevoked", {
                defaultValue: "Institutional badge revoked.",
            });
            setPanelNotice({ type: "ok", text: successText });
            toast.success(successText);
        } catch (err) {
            const errText =
                err instanceof Error && err.message
                    ? err.message
                    : t("admin.credibility.badgeActionError", {
                          defaultValue: "Badge update failed.",
                      });
            setPanelNotice({ type: "err", text: errText });
            toast.error(errText);
        }
    };

    const isBadgePending =
        resolvingUser || grantBadgeMutation.isPending || revokeBadgeMutation.isPending;
    const hasBadgeTarget = Boolean(selectedUser || userQuery.trim().replace(/^@+/, ""));
    const cleanSearch = userQuery.trim().replace(/^@+/, "");

    const getIncidentStatusMeta = (status: BrigadeShieldStatus) => {
        if (status === "brigade_confirmed") {
            return {
                tone: "rose" as const,
                label: t("profile.credibility.moderation.brigadeStatusConfirmed", {
                    defaultValue: "Brigade Confirmed",
                }),
            };
        }
        if (status === "organic_confirmed") {
            return {
                tone: "emerald" as const,
                label: t("profile.credibility.moderation.brigadeStatusOrganic", {
                    defaultValue: "Organic Confirmed",
                }),
            };
        }
        return {
            tone: "amber" as const,
            label: t("profile.credibility.moderation.brigadeStatusOpen", {
                defaultValue: "Open",
            }),
        };
    };

    return (
        <div className="space-y-4">
            {panelNotice && (
                <div
                    role="status"
                    className={cn(
                        "px-4 py-3 rounded-lg text-[13px] font-medium flex items-center gap-2 border",
                        panelNotice.type === "ok"
                            ? "bg-emerald-500/8 border-emerald-500/25 text-emerald-700 dark:text-emerald-400"
                            : "bg-rose-500/8 border-rose-500/25 text-rose-600 dark:text-rose-400"
                    )}
                >
                    <AppIcon
                        icon={panelNotice.type === "ok" ? CheckCircle : WarningCircle}
                        weight="regular"
                        className="size-4 shrink-0"
                    />
                    <span>{panelNotice.text}</span>
                </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* 1. Brigade Shield Resolution Queue */}
                <section
                    className={cn(
                        "rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-5 space-y-4",
                        isAdmin ? "xl:col-span-8" : "xl:col-span-12"
                    )}
                >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <h2 className="text-sm font-semibold text-text truncate">
                                {t("profile.credibility.moderation.brigadeQueueTitle", {
                                    defaultValue: "Brigade Shield Queue",
                                })}
                            </h2>
                            <span className="text-xs text-text-faint tabular-nums">
                                {incidents.length}
                            </span>
                            {fetchingIncidents && incidents.length > 0 && (
                                <Spinner size="xs" className="text-text-faint shrink-0" />
                            )}
                        </div>
                        <TabBar<IncidentStatusFilter>
                            items={[
                                {
                                    id: "open",
                                    label: t("profile.credibility.moderation.brigadeStatusOpen", {
                                        defaultValue: "Open",
                                    }),
                                },
                                {
                                    id: "brigade_confirmed",
                                    label: t("profile.credibility.moderation.brigadeStatusConfirmed", {
                                        defaultValue: "Brigade Confirmed",
                                    }),
                                },
                                {
                                    id: "organic_confirmed",
                                    label: t("profile.credibility.moderation.brigadeStatusOrganic", {
                                        defaultValue: "Organic Confirmed",
                                    }),
                                },
                                {
                                    id: "all",
                                    label: t("admin.reports.filterAll", { defaultValue: "All" }),
                                },
                            ]}
                            value={statusFilter}
                            onChange={setStatusFilter}
                            ariaLabel={t("profile.credibility.moderation.brigadeQueueTitle", {
                                defaultValue: "Brigade Shield Queue",
                            })}
                            variant="segmented"
                            layout="wrap"
                            size="sm"
                        />
                    </div>

                    <AdminTableFrame
                        loading={loadingIncidents || fetchingIncidents}
                        hasRows={incidents.length > 0}
                        loadingText={t("admin.credibility.loadingIncidents", {
                            defaultValue: "Loading Brigade Shield incidents...",
                        })}
                        error={
                            incidentsError ? (
                                <div className="p-4 rounded-lg bg-rose-500/8 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center justify-between gap-3">
                                    <span>
                                        {t("admin.credibility.loadIncidentsError", {
                                            defaultValue: "Failed to load Brigade Shield queue.",
                                        })}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => void refetchIncidents()}
                                        className="px-3 py-1 rounded-md border border-border/60 bg-surface text-text font-medium cursor-pointer"
                                    >
                                        {t("common.retry", { defaultValue: "Retry" })}
                                    </button>
                                </div>
                            ) : undefined
                        }
                        empty={
                            <EmptyState
                                variant="plain"
                                icon={<AppIcon icon={ShieldWarning} weight="regular" />}
                                title={t("admin.credibility.emptyIncidents", {
                                    defaultValue: "No Brigade Shield incidents in this queue.",
                                })}
                            />
                        }
                    >
                        <table className={cn(ADMIN_TABLE_CLASS, "min-w-[680px]")}>
                            <thead className={ADMIN_THEAD_CLASS}>
                                <tr>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[33%]")}>
                                        {t("admin.credibility.colTarget", {
                                            defaultValue: "Target",
                                        })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[19%]")}>
                                        {t("admin.credibility.colAuthor", {
                                            defaultValue: "Author",
                                        })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[11%] text-right")}>
                                        {t("admin.credibility.colDownvotes", {
                                            defaultValue: "Downvotes",
                                        })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[16%]")}>
                                        {t("admin.credibility.colStatus", {
                                            defaultValue: "Status",
                                        })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[11%]")}>
                                        {t("admin.credibility.colTime", {
                                            defaultValue: "Time",
                                        })}
                                    </th>
                                    <th className={cn(ADMIN_TH_CLASS, "w-[10%] text-right")}>
                                        {t("admin.credibility.colActions", {
                                            defaultValue: "Actions",
                                        })}
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {incidents.map((incident) => {
                                    const statusMeta = getIncidentStatusMeta(incident.status);
                                    const authorLabel = incident.authorProfile?.username
                                        ? `@${incident.authorProfile.username}`
                                        : formatShortId(incident.authorId);
                                    const targetLabel =
                                        incident.targetPreview || `#${incident.targetId}`;

                                    return (
                                        <tr key={incident.id} className={ADMIN_TR_CLASS}>
                                            <td className={ADMIN_TD_CLASS}>
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <Badge
                                                        variant="neutral"
                                                        size="xs"
                                                        uppercase
                                                        className="shrink-0"
                                                    >
                                                        {incident.targetType}
                                                    </Badge>
                                                    <span
                                                        className="text-[13px] text-text truncate"
                                                        title={targetLabel}
                                                    >
                                                        {targetLabel}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                <span
                                                    className={cn(
                                                        "text-[13px] block truncate",
                                                        incident.authorProfile?.username
                                                            ? "font-medium text-text"
                                                            : "font-mono text-xs text-text-muted"
                                                    )}
                                                    title={
                                                        incident.authorProfile?.name ||
                                                        incident.authorId
                                                    }
                                                >
                                                    {authorLabel}
                                                </span>
                                            </td>
                                            <td
                                                className={cn(
                                                    ADMIN_TD_CLASS,
                                                    "text-right tabular-nums font-medium text-amber-700 dark:text-amber-400"
                                                )}
                                            >
                                                {incident.triggerDownvoteCount}
                                            </td>
                                            <td className={ADMIN_TD_CLASS}>
                                                <AdminStatusDot
                                                    tone={statusMeta.tone}
                                                    label={statusMeta.label}
                                                    muted={incident.status === "open"}
                                                />
                                            </td>
                                            <td
                                                className={cn(
                                                    ADMIN_TD_CLASS,
                                                    "text-xs text-text-muted tabular-nums whitespace-nowrap"
                                                )}
                                            >
                                                {formatTimeAgo(incident.createdAt, t)}
                                            </td>
                                            <td className={cn(ADMIN_TD_CLASS, "text-right")}>
                                                {incident.status === "open" ? (
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            resolvingIncidentId === incident.id ||
                                                            resolveIncidentMutation.isPending
                                                        }
                                                        onClick={() => openReviewModal(incident)}
                                                        className="h-7 px-2.5 rounded-md border border-border/70 bg-transparent hover:bg-surface-hover text-text text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                                                    >
                                                        {t("admin.credibility.review", {
                                                            defaultValue: "Review",
                                                        })}
                                                    </button>
                                                ) : (
                                                    <span className="text-text-faint text-xs">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </AdminTableFrame>
                </section>

                {/* 2. Manual Institutional Badge Grant / Revoke (ADMIN only) */}
                {isAdmin && (
                    <section className="xl:col-span-4 rounded-xl bg-surface border border-border-subtle/90 dark:border-t-white/[0.06] p-5 space-y-4">
                        <div className="space-y-1">
                            <h2 className="text-sm font-semibold text-text">
                                {t("profile.credibility.moderation.grantBadgeTitle", {
                                    defaultValue: "Grant Institutional Badge",
                                })}
                            </h2>
                            <p className="text-xs text-text-muted">
                                {t("admin.credibility.badgePanelSubtitle", {
                                    defaultValue:
                                        "Assign or revoke official institutional verification badges (Slot 1 locked).",
                                })}
                            </p>
                        </div>

                        <form onSubmit={(e) => void handleGrantBadge(e)} className="space-y-3.5">
                            <div className="space-y-1.5" ref={comboboxRef}>
                                <label className="text-xs font-medium block text-text">
                                    {t("admin.credibility.targetUsernameLabel", {
                                        defaultValue: "Target user *",
                                    })}
                                </label>
                                {selectedUser ? (
                                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-bg/60 border border-border/70">
                                        <div className="min-w-0 flex items-center gap-2">
                                            <span className="text-[13px] font-medium text-text truncate">
                                                @{selectedUser.username}
                                            </span>
                                            {selectedUser.name && (
                                                <span className="text-xs text-text-faint truncate">
                                                    {selectedUser.name}
                                                </span>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedUser(null);
                                                setUserQuery("");
                                                setSuggestions([]);
                                            }}
                                            aria-label={t("common.clear", {
                                                defaultValue: "Clear",
                                            })}
                                            className="size-5 rounded grid place-items-center text-text-faint hover:text-text hover:bg-surface-hover cursor-pointer shrink-0"
                                        >
                                            <AppIcon icon={X} weight="bold" className="size-3" />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <input
                                            type="text"
                                            autoComplete="off"
                                            value={userQuery}
                                            onFocus={() => setDropdownOpen(true)}
                                            onChange={(e) => {
                                                const next = e.target.value;
                                                setUserQuery(next);
                                                setDropdownOpen(true);
                                                if (!next.trim().replace(/^@+/, "")) {
                                                    setSuggestions([]);
                                                    setSearchingUsers(false);
                                                }
                                            }}
                                            placeholder={t(
                                                "admin.credibility.targetUsernamePlaceholder",
                                                {
                                                    defaultValue: "Search by @username…",
                                                }
                                            )}
                                            className="w-full bg-bg/60 border border-border/70 rounded-lg px-3 py-2 text-[13px] text-text placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-primary"
                                        />
                                        {dropdownOpen && cleanSearch.length > 0 && (
                                            <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg bg-surface border border-border-subtle/90 max-h-56 overflow-y-auto py-1">
                                                {searchingUsers ? (
                                                    <div className="px-3 py-2.5 text-xs text-text-muted flex items-center gap-2">
                                                        <Spinner size="xs" />
                                                        <span>
                                                            {t("admin.credibility.searchingUsers", {
                                                                defaultValue: "Searching users…",
                                                            })}
                                                        </span>
                                                    </div>
                                                ) : suggestions.length === 0 ? (
                                                    <p className="px-3 py-2.5 text-xs text-text-faint">
                                                        {t("admin.credibility.noUsersFound", {
                                                            defaultValue: "No matching users found.",
                                                        })}
                                                    </p>
                                                ) : (
                                                    suggestions.map((profile) => (
                                                        <button
                                                            key={profile.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedUser({
                                                                    id: profile.id,
                                                                    username: profile.username,
                                                                    name: profile.name,
                                                                });
                                                                setUserQuery("");
                                                                setDropdownOpen(false);
                                                            }}
                                                            className="w-full px-3 py-2 text-left hover:bg-surface-hover/65 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                                                        >
                                                            <span className="text-[13px] font-medium text-text truncate">
                                                                @{profile.username}
                                                            </span>
                                                            {profile.name && (
                                                                <span className="text-xs text-text-faint truncate">
                                                                    {profile.name}
                                                                </span>
                                                            )}
                                                        </button>
                                                    ))
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-medium block text-text">
                                    {t("admin.credibility.badgeTypeLabel", {
                                        defaultValue: "Institutional Badge",
                                    })}
                                </label>
                                <select
                                    value={selectedBadgeId}
                                    onChange={(e) => setSelectedBadgeId(e.target.value as ManualBadgeId)}
                                    className="w-full bg-bg/60 border border-border/70 rounded-lg px-3 py-2 text-[13px] text-text focus:outline-none focus:ring-1 focus:ring-primary"
                                >
                                    {MANUAL_BADGE_IDS.map((id) => {
                                        const token = getBadgeToken(id);
                                        const fallbackName =
                                            language === "vi" ? token?.nameVi : token?.nameEn;
                                        const label = t(`profile.credibility.badges.catalog.${id}.name`, {
                                            defaultValue: fallbackName || id,
                                        });
                                        return (
                                            <option key={id} value={id}>
                                                {label} ({id})
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-medium block text-text">
                                    {t("admin.credibility.badgeNoteLabel", {
                                        defaultValue: "Grant Note (optional)",
                                    })}
                                </label>
                                <input
                                    type="text"
                                    value={badgeNote}
                                    onChange={(e) => setBadgeNote(e.target.value)}
                                    placeholder={t("admin.credibility.badgeNotePlaceholder", {
                                        defaultValue: "Verification reference or reason...",
                                    })}
                                    className="w-full bg-bg/60 border border-border/70 rounded-lg px-3 py-2 text-[13px] text-text placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div className="flex items-center gap-2 pt-1 flex-wrap">
                                <button
                                    type="submit"
                                    disabled={isBadgePending || !hasBadgeTarget}
                                    className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                    {grantBadgeMutation.isPending || resolvingUser ? (
                                        <Spinner size="xs" />
                                    ) : (
                                        <AppIcon icon={Medal} weight="regular" className="size-3.5" />
                                    )}
                                    <span>
                                        {t("profile.credibility.moderation.grantBadgeTitle", {
                                            defaultValue: "Grant Institutional Badge",
                                        })}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    disabled={isBadgePending || !hasBadgeTarget}
                                    onClick={() => void handleRevokeBadge()}
                                    className="h-9 px-3.5 rounded-lg border border-border/70 bg-transparent hover:bg-rose-500/10 hover:border-rose-500/35 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-50 text-text-muted text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                    {revokeBadgeMutation.isPending ? (
                                        <Spinner size="xs" />
                                    ) : (
                                        <AppIcon icon={Trash} weight="regular" className="size-3.5" />
                                    )}
                                    <span>
                                        {t("profile.credibility.moderation.revokeBadgeTitle", {
                                            defaultValue: "Revoke Institutional Badge",
                                        })}
                                    </span>
                                </button>
                            </div>
                        </form>

                        <div className="pt-3 border-t border-border/50 flex items-center gap-2 text-xs text-text-faint">
                            <AppIcon icon={ShieldCheck} weight="regular" className="size-4 text-primary/80 shrink-0" />
                            <span>
                                {t("profile.credibility.badges.institutionalSlot1Hint", {
                                    defaultValue:
                                        "Institutional badges are automatically locked to Slot 1 for verification prominence.",
                                })}
                            </span>
                        </div>
                    </section>
                )}
            </div>

            {/* Brigade Review Modal */}
            <AppModal
                isOpen={Boolean(reviewingIncident)}
                onClose={() => {
                    if (resolveIncidentMutation.isPending) return;
                    setReviewingIncident(null);
                }}
                title={t("admin.credibility.reviewTitle", {
                    defaultValue: "Review Brigade Incident",
                })}
                maxWidth="md"
                footer={
                    <>
                        <button
                            type="button"
                            disabled={resolveIncidentMutation.isPending}
                            onClick={() => setReviewingIncident(null)}
                            className="h-8 px-3.5 rounded-lg border border-border/70 bg-transparent hover:bg-surface-hover text-text-muted hover:text-text text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {t("common.cancel", { defaultValue: "Cancel" })}
                        </button>
                        <button
                            type="button"
                            disabled={resolveIncidentMutation.isPending}
                            onClick={() => void handleConfirmReview()}
                            className={cn(
                                "h-8 px-4 rounded-lg text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50",
                                verdictChoice === "brigade_confirmed"
                                    ? "bg-rose-600 hover:bg-rose-500"
                                    : "bg-emerald-600 hover:bg-emerald-500"
                            )}
                        >
                            {resolveIncidentMutation.isPending && <Spinner size="xs" />}
                            <span>
                                {t("admin.credibility.confirmVerdict", {
                                    defaultValue: "Confirm verdict",
                                })}
                            </span>
                        </button>
                    </>
                }
            >
                {reviewingIncident && (
                    <div className="space-y-4">
                        <div className="rounded-lg bg-bg/60 border border-border-subtle/80 p-3 space-y-1.5 text-xs">
                            <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="neutral" size="xs" uppercase>
                                    {reviewingIncident.targetType}
                                </Badge>
                                <span className="font-medium text-text">
                                    {reviewingIncident.authorProfile?.username
                                        ? `@${reviewingIncident.authorProfile.username}`
                                        : formatShortId(reviewingIncident.authorId)}
                                </span>
                                <span className="text-text-faint">·</span>
                                <span className="text-amber-700 dark:text-amber-400 font-medium tabular-nums">
                                    {t("admin.credibility.triggerDownvotesLabel", {
                                        defaultValue: "Rapid downvotes:",
                                    })}{" "}
                                    {reviewingIncident.triggerDownvoteCount}
                                </span>
                            </div>
                            <p className="text-[13px] text-text-muted break-words">
                                {reviewingIncident.targetPreview || `#${reviewingIncident.targetId}`}
                            </p>
                        </div>

                        <div className="space-y-2">
                            <p className="text-xs font-medium text-text">
                                {t("admin.credibility.verdictLabel", {
                                    defaultValue: "Resolution verdict",
                                })}
                            </p>
                            <label
                                className={cn(
                                    "flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors",
                                    verdictChoice === "brigade_confirmed"
                                        ? "border-rose-500/45 bg-rose-500/8"
                                        : "border-border-subtle/90 hover:bg-surface-hover/40"
                                )}
                            >
                                <input
                                    type="radio"
                                    name="brigade-verdict"
                                    checked={verdictChoice === "brigade_confirmed"}
                                    onChange={() => setVerdictChoice("brigade_confirmed")}
                                    className="mt-0.5 accent-rose-500"
                                />
                                <div className="min-w-0">
                                    <p className="text-[13px] font-medium text-text">
                                        {t("profile.credibility.shield.resolveBrigadeConfirmed", {
                                            defaultValue: "Confirm Brigade Attack",
                                        })}
                                    </p>
                                    <p className="text-xs text-text-muted mt-0.5">
                                        {t("admin.credibility.brigadeHint", {
                                            defaultValue:
                                                "Remove deferred downvotes and penalize brigading accounts.",
                                        })}
                                    </p>
                                </div>
                            </label>
                            <label
                                className={cn(
                                    "flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors",
                                    verdictChoice === "organic_confirmed"
                                        ? "border-emerald-500/45 bg-emerald-500/8"
                                        : "border-border-subtle/90 hover:bg-surface-hover/40"
                                )}
                            >
                                <input
                                    type="radio"
                                    name="brigade-verdict"
                                    checked={verdictChoice === "organic_confirmed"}
                                    onChange={() => setVerdictChoice("organic_confirmed")}
                                    className="mt-0.5 accent-emerald-500"
                                />
                                <div className="min-w-0">
                                    <p className="text-[13px] font-medium text-text">
                                        {t("profile.credibility.shield.resolveOrganicConfirmed", {
                                            defaultValue: "Confirm Organic Downvotes",
                                        })}
                                    </p>
                                    <p className="text-xs text-text-muted mt-0.5">
                                        {t("admin.credibility.organicHint", {
                                            defaultValue:
                                                "Apply deferred downvotes normally to the author.",
                                        })}
                                    </p>
                                </div>
                            </label>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-medium block text-text">
                                {t("admin.credibility.resolutionNotePlaceholder", {
                                    defaultValue: "Moderation note (optional)...",
                                })}
                            </label>
                            <input
                                type="text"
                                value={resolutionNote}
                                onChange={(e) => setResolutionNote(e.target.value)}
                                placeholder={t("admin.credibility.resolutionNotePlaceholder", {
                                    defaultValue: "Moderation note (optional)...",
                                })}
                                className="w-full bg-bg/60 border border-border/70 rounded-lg px-3 py-2 text-[13px] text-text placeholder:text-text-faint focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                        </div>
                    </div>
                )}
            </AppModal>
        </div>
    );
}
