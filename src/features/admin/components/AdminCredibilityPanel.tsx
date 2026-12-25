import React, { useId, useState } from "react";
import {
    CheckCircle,
    Medal,
    ShieldCheck,
    ShieldWarning,
    Trash,
    WarningCircle,
    XCircle,
} from "@phosphor-icons/react";
import { AppIcon } from "@/shared/components/ui/Icon";
import {
    Badge,
    EmptyState,
    SectionHeader,
    Spinner,
    TabBar,
} from "@/shared/components/ui";
import {
    useBrigadeIncidentsQuery,
    useGrantBadgeAdminMutation,
    useResolveBrigadeIncidentMutation,
    useRevokeBadgeAdminMutation,
} from "@/shared/api/useQueries";
import type {
    BrigadeResolutionVerdict,
    BrigadeShieldStatus,
} from "@/shared/api/types/credibility.types";
import {
    getBadgeToken,
    MANUAL_BADGE_IDS,
    type ManualBadgeId,
} from "@/shared/constants/credibilityRanks";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { formatTimeAgo } from "@/shared/utils/formatTimeAgo";
import { toast } from "@/shared/store/useToastStore";

export interface AdminCredibilityPanelProps {
    users?: Array<{ id: string; email: string; role: string }>;
    /** Fail-closed: manual institutional badge grant/revoke is ADMIN-only on backend. */
    isAdmin?: boolean;
}

type IncidentStatusFilter = "all" | BrigadeShieldStatus;

export function AdminCredibilityPanel({
    users = [],
    isAdmin = false,
}: AdminCredibilityPanelProps) {
    const { t, language } = useTranslation();
    const userListId = useId();

    const [statusFilter, setStatusFilter] = useState<IncidentStatusFilter>("open");
    const [incidentNotes, setIncidentNotes] = useState<Record<string, string>>({});
    const [resolvingIncidentId, setResolvingIncidentId] = useState<string | null>(null);

    const [badgeUserId, setBadgeUserId] = useState("");
    const [selectedBadgeId, setSelectedBadgeId] = useState<ManualBadgeId>("verified_creator");
    const [badgeNote, setBadgeNote] = useState("");
    const [panelNotice, setPanelNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

    const {
        data: incidentsData,
        isLoading: loadingIncidents,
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

    const handleResolveIncident = async (id: string, verdict: BrigadeResolutionVerdict) => {
        setResolvingIncidentId(id);
        setPanelNotice(null);
        try {
            const note = incidentNotes[id]?.trim();
            await resolveIncidentMutation.mutateAsync({
                id,
                data: {
                    verdict,
                    ...(note ? { note } : {}),
                },
            });
            const successText = t("admin.credibility.brigadeResolved", {
                defaultValue: "Brigade Shield incident updated.",
            });
            setPanelNotice({ type: "ok", text: successText });
            toast.success(successText);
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

    const handleGrantBadge = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedUserId = badgeUserId.trim();
        if (!trimmedUserId) return;
        setPanelNotice(null);
        try {
            await grantBadgeMutation.mutateAsync({
                userId: trimmedUserId,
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
        const trimmedUserId = badgeUserId.trim();
        if (!trimmedUserId) return;
        setPanelNotice(null);
        try {
            await revokeBadgeMutation.mutateAsync({
                userId: trimmedUserId,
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

    const isBadgePending = grantBadgeMutation.isPending || revokeBadgeMutation.isPending;

    return (
        <div className="space-y-8">
            {panelNotice && (
                <div
                    role="status"
                    className={`p-3.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
                        panelNotice.type === "ok"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                    }`}
                >
                    <AppIcon
                        icon={panelNotice.type === "ok" ? CheckCircle : WarningCircle}
                        className="size-4 shrink-0"
                    />
                    <span>{panelNotice.text}</span>
                </div>
            )}

            {/* 1. Brigade Shield Resolution Queue */}
            <section className="space-y-4">
                <SectionHeader
                    title={t("profile.credibility.moderation.brigadeQueueTitle", {
                        defaultValue: "Brigade Shield Queue",
                    })}
                    className="flex-wrap"
                    action={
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
                            layout="scroll"
                            size="sm"
                        />
                    }
                />

                {loadingIncidents ? (
                    <div className="py-8 text-center text-xs text-text-muted flex flex-col items-center gap-2">
                        <Spinner size="md" className="text-primary" />
                        <span>
                            {t("admin.credibility.loadingIncidents", {
                                defaultValue: "Loading Brigade Shield incidents...",
                            })}
                        </span>
                    </div>
                ) : incidentsError ? (
                    <div className="p-4 rounded-xl bg-rose-500/10 text-rose-500 text-xs flex items-center justify-between gap-2">
                        <span>
                            {t("admin.credibility.loadIncidentsError", {
                                defaultValue: "Failed to load Brigade Shield queue.",
                            })}
                        </span>
                        <button
                            type="button"
                            onClick={() => void refetchIncidents()}
                            className="px-3 py-1 rounded-lg bg-surface text-text font-bold cursor-pointer"
                        >
                            {t("common.retry", { defaultValue: "Retry" })}
                        </button>
                    </div>
                ) : incidents.length === 0 ? (
                    <EmptyState
                        variant="plain"
                        className="py-8"
                        icon={<AppIcon icon={ShieldWarning} />}
                        title={t("admin.credibility.emptyIncidents", {
                            defaultValue: "No Brigade Shield incidents in this queue.",
                        })}
                    />
                ) : (
                    <div className="space-y-3">
                        {incidents.map((incident) => (
                            <div
                                key={incident.id}
                                className="p-4 rounded-xl bg-surface-inner border border-border/60 flex flex-col gap-3"
                            >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <Badge variant="primary" size="xs" uppercase>
                                            {incident.targetType}
                                        </Badge>
                                        <span className="text-xs font-bold text-text font-mono">
                                            {incident.targetId}
                                        </span>
                                        <Badge
                                            variant={
                                                incident.status === "brigade_confirmed"
                                                    ? "danger"
                                                    : incident.status === "organic_confirmed"
                                                    ? "success"
                                                    : "warning"
                                            }
                                            size="xs"
                                        >
                                            {incident.status === "open"
                                                ? t("profile.credibility.moderation.brigadeStatusOpen", {
                                                      defaultValue: "Open",
                                                  })
                                                : incident.status === "brigade_confirmed"
                                                ? t("profile.credibility.moderation.brigadeStatusConfirmed", {
                                                      defaultValue: "Brigade Confirmed",
                                                  })
                                                : t("profile.credibility.moderation.brigadeStatusOrganic", {
                                                      defaultValue: "Organic Confirmed",
                                                  })}
                                        </Badge>
                                    </div>
                                    <span className="text-[11px] text-text-faint tabular-nums">
                                        {formatTimeAgo(incident.createdAt, t)}
                                    </span>
                                </div>

                                <div className="flex items-center gap-4 flex-wrap text-xs text-text-muted">
                                    <span>
                                        {t("admin.credibility.authorIdLabel", {
                                            defaultValue: "Author:",
                                        })}{" "}
                                        <code className="text-text font-mono">{incident.authorId}</code>
                                    </span>
                                    <span>
                                        {t("admin.credibility.triggerDownvotesLabel", {
                                            defaultValue: "Rapid downvotes:",
                                        })}{" "}
                                        <strong className="text-amber-500 tabular-nums">
                                            {incident.triggerDownvoteCount}
                                        </strong>
                                    </span>
                                </div>

                                {incident.status === "open" && (
                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                                        <input
                                            type="text"
                                            value={incidentNotes[incident.id] ?? ""}
                                            onChange={(e) =>
                                                setIncidentNotes((prev) => ({
                                                    ...prev,
                                                    [incident.id]: e.target.value,
                                                }))
                                            }
                                            placeholder={t("admin.credibility.resolutionNotePlaceholder", {
                                                defaultValue: "Moderation note (optional)...",
                                            })}
                                            className="flex-1 bg-surface border border-border/70 rounded-lg px-3 py-1.5 text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
                                        />
                                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                            <button
                                                type="button"
                                                disabled={
                                                    resolvingIncidentId === incident.id ||
                                                    resolveIncidentMutation.isPending
                                                }
                                                onClick={() =>
                                                    void handleResolveIncident(
                                                        incident.id,
                                                        "brigade_confirmed"
                                                    )
                                                }
                                                className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                            >
                                                <AppIcon icon={XCircle} className="size-3.5" />
                                                <span>
                                                    {t("profile.credibility.shield.resolveBrigadeConfirmed", {
                                                        defaultValue: "Confirm Brigade Attack",
                                                    })}
                                                </span>
                                            </button>
                                            <button
                                                type="button"
                                                disabled={
                                                    resolvingIncidentId === incident.id ||
                                                    resolveIncidentMutation.isPending
                                                }
                                                onClick={() =>
                                                    void handleResolveIncident(
                                                        incident.id,
                                                        "organic_confirmed"
                                                    )
                                                }
                                                className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                                            >
                                                <AppIcon icon={CheckCircle} className="size-3.5" />
                                                <span>
                                                    {t("profile.credibility.shield.resolveOrganicConfirmed", {
                                                        defaultValue: "Confirm Organic Downvotes",
                                                    })}
                                                </span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {isAdmin && (
                <>
                    <div className="h-px bg-border/60" />

                    {/* 2. Manual Institutional Badge Grant / Revoke (ADMIN only) */}
                    <section className="space-y-4 max-w-2xl">
                        <SectionHeader
                            title={t("profile.credibility.moderation.grantBadgeTitle", {
                                defaultValue: "Grant Institutional Badge",
                            })}
                            subtitle={t("admin.credibility.badgePanelSubtitle", {
                                defaultValue:
                                    "Assign or revoke official institutional verification badges (Slot 1 locked).",
                            })}
                        />

                        <form
                            onSubmit={(e) => void handleGrantBadge(e)}
                            className="p-4 rounded-xl bg-surface-inner border border-border/60 space-y-3"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold block text-text">
                                        {t("admin.credibility.targetUserIdLabel", {
                                            defaultValue: "Target User UUID *",
                                        })}
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        list={users.length > 0 ? userListId : undefined}
                                        value={badgeUserId}
                                        onChange={(e) => setBadgeUserId(e.target.value)}
                                        placeholder={t("admin.credibility.targetUserIdPlaceholder", {
                                            defaultValue: "Paste user UUID...",
                                        })}
                                        className="w-full bg-surface border border-border/70 rounded-lg px-3 py-2 text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
                                    />
                                    {users.length > 0 && (
                                        <datalist id={userListId}>
                                            {users.map((u) => (
                                                <option key={u.id} value={u.id}>
                                                    {u.email} ({u.role})
                                                </option>
                                            ))}
                                        </datalist>
                                    )}
                                </div>

                                <div className="space-y-1">
                                    <label className="text-xs font-bold block text-text">
                                        {t("admin.credibility.badgeTypeLabel", {
                                            defaultValue: "Institutional Badge",
                                        })}
                                    </label>
                                    <select
                                        value={selectedBadgeId}
                                        onChange={(e) => setSelectedBadgeId(e.target.value as ManualBadgeId)}
                                        className="w-full bg-surface border border-border/70 rounded-lg px-3 py-2 text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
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
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-bold block text-text">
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
                                    className="w-full bg-surface border border-border/70 rounded-lg px-3 py-2 text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                            </div>

                            <div className="flex items-center gap-2 pt-1 flex-wrap">
                                <button
                                    type="submit"
                                    disabled={isBadgePending || !badgeUserId.trim()}
                                    className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                    {grantBadgeMutation.isPending ? (
                                        <Spinner size="xs" />
                                    ) : (
                                        <AppIcon icon={Medal} className="size-3.5" />
                                    )}
                                    <span>
                                        {t("profile.credibility.moderation.grantBadgeTitle", {
                                            defaultValue: "Grant Institutional Badge",
                                        })}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    disabled={isBadgePending || !badgeUserId.trim()}
                                    onClick={() => void handleRevokeBadge()}
                                    className="px-4 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-50 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                    {revokeBadgeMutation.isPending ? (
                                        <Spinner size="xs" />
                                    ) : (
                                        <AppIcon icon={Trash} className="size-3.5" />
                                    )}
                                    <span>
                                        {t("profile.credibility.moderation.revokeBadgeTitle", {
                                            defaultValue: "Revoke Institutional Badge",
                                        })}
                                    </span>
                                </button>
                            </div>
                        </form>

                        <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                            <AppIcon icon={ShieldCheck} className="size-3.5 text-primary shrink-0" />
                            <span>
                                {t("profile.credibility.badges.institutionalSlot1Hint", {
                                    defaultValue:
                                        "Institutional badges are automatically locked to Slot 1 for verification prominence.",
                                })}
                            </span>
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
