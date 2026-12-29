import { useState } from "react";
import { ClockCounterClockwise } from "@phosphor-icons/react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { AppModal } from "@/shared/components/ui/AppModal";
import { EmptyState, ErrorState, Pagination, Spinner } from "@/shared/components/ui";
import { useMyDttLedgerQuery } from "@/shared/api/queries/credibility.queries";
import type { DttLedgerResponseDto } from "@/shared/api/types/credibility.types";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";

export interface CredibilityLedgerModalProps {
    isOpen: boolean;
    onClose: () => void;
    t?: TranslateFn;
}

export interface CredibilityLedgerContentProps {
    ledger?: DttLedgerResponseDto | null;
    isLoading: boolean;
    isError?: boolean;
    page: number;
    onPageChange: (page: number) => void;
    t?: TranslateFn;
}

export function CredibilityLedgerContent({
    ledger,
    isLoading,
    isError = false,
    page,
    onPageChange,
    t: propT,
}: CredibilityLedgerContentProps) {
    const { t: hookT, language } = useTranslation();
    const t = propT || hookT;

    if (isLoading && !ledger) {
        return (
            <div className="py-12 flex items-center justify-center">
                <Spinner size={24} className="text-primary" />
            </div>
        );
    }

    if (isError) {
        return (
            <ErrorState
                variant="rose"
                message={t("profile.credibility.ledger.loadError", {
                    defaultValue: "Unable to load DTT history right now.",
                })}
            />
        );
    }

    const entries = ledger?.data ?? [];
    if (entries.length === 0) {
        return (
            <EmptyState
                variant="inner"
                className="py-10 px-6"
                icon={<AppIcon icon={ClockCounterClockwise} />}
                title={t("profile.credibility.ledger.empty")}
            />
        );
    }

    const meta = ledger?.meta;
    const totalPages = meta?.totalPages ?? 1;
    const dttUnit = t("profile.credibility.dttUnit", { defaultValue: "DTT" });
    const locale = language === "vi" ? "vi-VN" : "en-US";

    return (
        <div className="flex flex-col gap-4">
            <div className="overflow-x-auto rounded-xl bg-surface-inner">
                <table className="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr className="border-b border-border-subtle/60 text-[11px] font-bold uppercase tracking-wider text-text-faint">
                            <th className="py-2.5 px-3.5">
                                {t("profile.credibility.ledger.eventColumn", {
                                    defaultValue: "Event",
                                })}
                            </th>
                            <th className="py-2.5 px-3 text-right">
                                {t("profile.credibility.ledger.deltaColumn", {
                                    defaultValue: "Change",
                                })}
                            </th>
                            <th className="py-2.5 px-3 text-right">
                                {t("profile.credibility.ledger.balanceColumn", {
                                    defaultValue: "Balance",
                                })}
                            </th>
                            <th className="py-2.5 px-3.5 text-right">
                                {t("profile.credibility.ledger.timeColumn", {
                                    defaultValue: "Time",
                                })}
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle/40">
                        {entries.map((entry) => {
                            const delta = entry.dttDelta;
                            const formattedDelta =
                                delta > 0 ? `+${delta.toLocaleString()}` : delta.toLocaleString();
                            const deltaColorClass =
                                delta > 0
                                    ? "text-emerald-400"
                                    : delta < 0
                                    ? "text-rose-400"
                                    : "text-text-muted";

                            const eventLabel = t(
                                `profile.credibility.ledger.events.${entry.eventType}`,
                                { defaultValue: String(entry.eventType) }
                            );

                            const formattedDate = new Date(entry.createdAt).toLocaleString(locale, {
                                dateStyle: "short",
                                timeStyle: "short",
                            });

                            return (
                                <tr
                                    key={entry.id}
                                    className="hover:bg-surface-hover/50 transition-colors"
                                >
                                    <td className="py-2.5 px-3.5 font-semibold text-text">
                                        {eventLabel}
                                    </td>
                                    <td
                                        className={cn(
                                            "py-2.5 px-3 text-right font-bold tabular-nums whitespace-nowrap",
                                            deltaColorClass
                                        )}
                                    >
                                        {formattedDelta} {dttUnit}
                                    </td>
                                    <td className="py-2.5 px-3 text-right font-medium text-text-muted tabular-nums whitespace-nowrap">
                                        {entry.balanceAfter.toLocaleString()} {dttUnit}
                                    </td>
                                    <td className="py-2.5 px-3.5 text-right text-text-faint tabular-nums whitespace-nowrap">
                                        {formattedDate}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {totalPages > 1 && (
                <Pagination
                    currentPage={meta?.page ?? page}
                    totalPages={totalPages}
                    totalItems={meta?.total}
                    itemsPerPage={meta?.limit ?? 10}
                    onPageChange={onPageChange}
                    className="pt-3"
                />
            )}
        </div>
    );
}

export function CredibilityLedgerModal({
    isOpen,
    onClose,
    t: propT,
}: CredibilityLedgerModalProps) {
    const { t: hookT } = useTranslation();
    const t = propT || hookT;
    const [page, setPage] = useState(1);

    const { data, isLoading, isError } = useMyDttLedgerQuery(
        { page, limit: 10 },
        { enabled: isOpen }
    );

    const handleClose = () => {
        setPage(1);
        onClose();
    };

    return (
        <AppModal
            isOpen={isOpen}
            onClose={handleClose}
            title={t("profile.credibility.ledger.title")}
            subtitle={t("profile.credibility.ledger.subtitle")}
            icon={<AppIcon icon={ClockCounterClockwise} className="text-primary text-lg" />}
            maxWidth="2xl"
            footer={
                <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2 rounded-xl bg-surface-hover/80 hover:bg-surface-hover text-text font-semibold text-xs transition-colors cursor-pointer"
                >
                    {t("profile.close")}
                </button>
            }
        >
            <CredibilityLedgerContent
                ledger={data}
                isLoading={isLoading}
                isError={isError}
                page={page}
                onPageChange={setPage}
                t={t}
            />
        </AppModal>
    );
}
