import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { SectionHeader, SettingRow } from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";
import {
    Warning as faTriangleExclamation,
    Trash as faTrashCan,
    Crown as faCrown,
} from "@phosphor-icons/react";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

export interface TransferCandidate {
    id: string;
    label: string;
    handle?: string;
    role: string;
}

interface CommunityDangerZoneProps {
    communityName: string;
    membersCount: number;
    t: TranslateFn;
    transferCandidates: TransferCandidate[];
    isTransferModalOpen: boolean;
    transferTargetId: string;
    isTransferring: boolean;
    onOpenTransferModal: () => void;
    onCloseTransferModal: () => void;
    onTransferTargetChange: (id: string) => void;
    onConfirmTransfer: () => void;
    isDeleteModalOpen: boolean;
    isDeleting: boolean;
    onOpenDeleteModal: () => void;
    onCloseDeleteModal: () => void;
    onConfirmDelete: () => void;
}

export function CommunityDangerZone({
    communityName,
    membersCount,
    t,
    transferCandidates,
    isTransferModalOpen,
    transferTargetId,
    isTransferring,
    onOpenTransferModal,
    onCloseTransferModal,
    onTransferTargetChange,
    onConfirmTransfer,
    isDeleteModalOpen,
    isDeleting,
    onOpenDeleteModal,
    onCloseDeleteModal,
    onConfirmDelete,
}: CommunityDangerZoneProps) {
    return (
        <>
            <div className="p-4 sm:p-5 rounded-2xl bg-rose-500/8 flex flex-col gap-4 mt-2">
                <SectionHeader
                    tone="danger"
                    icon={<FontAwesomeIcon icon={faTriangleExclamation} className="text-sm" />}
                    title={t("hub.dangerZoneTitle")}
                />

                <div className="flex flex-col gap-2">
                    <SettingRow
                        variant="plain"
                        className="py-3 flex-col sm:flex-row sm:items-center gap-3"
                        title={<span className="text-xs font-bold">{t("hub.communitymanagesettings_239")}</span>}
                        description={t("hub.communitymanagesettings_240")}
                        control={
                            <button
                                type="button"
                                onClick={onOpenTransferModal}
                                className="px-3.5 py-1.5 rounded-xl bg-surface hover:bg-amber-500/12 text-xs font-semibold text-amber-600 dark:text-amber-400 transition-colors cursor-pointer shrink-0"
                            >
                                {t("hub.communitymanagesettings_241")}
                            </button>
                        }
                    />

                    <SettingRow
                        variant="plain"
                        className="pt-3 flex-col sm:flex-row sm:items-center gap-3"
                        title={
                            <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                                {t("hub.communitymanagesettings_242")}
                            </span>
                        }
                        description={t("hub.communitymanagesettings_243")}
                        control={
                            <button
                                type="button"
                                onClick={onOpenDeleteModal}
                                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0 shadow-xs inline-flex items-center gap-1.5"
                            >
                                <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
                                <span>{t("hub.communitymanagesettings_244")}</span>
                            </button>
                        }
                    />
                </div>
            </div>

            <AppModal
                isOpen={isTransferModalOpen}
                onClose={() => {
                    if (!isTransferring) onCloseTransferModal();
                }}
                title={t("hub.communitymanagesettings_245")}
                icon={<FontAwesomeIcon icon={faCrown} />}
                variant="security"
                maxWidth="md"
                closeOnBackdrop={!isTransferring}
                showCloseButton={!isTransferring}
                footer={
                    <>
                        <button
                            type="button"
                            disabled={isTransferring}
                            onClick={onCloseTransferModal}
                            className="px-3.5 py-1.5 rounded-xl bg-surface hover:bg-surface-hover text-xs font-semibold text-text-muted cursor-pointer transition-colors disabled:opacity-50"
                        >
                            {t("hub.communitymanagesettings_249")}
                        </button>
                        <button
                            type="button"
                            disabled={!transferTargetId || isTransferring}
                            onClick={onConfirmTransfer}
                            className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-xs font-bold text-black transition-colors cursor-pointer"
                        >
                            {isTransferring
                                ? t("hub.transferring")
                                : t("hub.communitymanagesettings_250")}
                        </button>
                    </>
                }
            >
                <p className="text-xs text-text-muted leading-relaxed">
                    {t("hub.communitymanagesettings_246")}
                </p>

                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-text">
                        {t("hub.communitymanagesettings_247")}
                    </label>
                    <select
                        value={transferTargetId}
                        onChange={(e) => onTransferTargetChange(e.target.value)}
                        className="h-9 px-3 rounded-xl bg-surface-inner text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                    >
                        <option value="">
                            {transferCandidates.length === 0
                                ? t("hub.noTransferCandidates")
                                : t("hub.selectMemberOption")}
                        </option>
                        {transferCandidates.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.label} {c.handle ? `(${c.handle})` : ""} — {c.role}
                            </option>
                        ))}
                    </select>
                </div>
            </AppModal>

            <ConfirmDialog
                isOpen={isDeleteModalOpen}
                onClose={onCloseDeleteModal}
                onConfirm={onConfirmDelete}
                title={t("hub.communitymanagesettings_251")}
                icon={<FontAwesomeIcon icon={faTrashCan} className="text-sm" />}
                variant="danger"
                warning={t("hub.deleteWarning", { name: communityName, count: membersCount })}
                confirmPhrase={communityName}
                confirmPhraseCaseInsensitive
                confirmPhraseLabel={t("hub.deleteConfirmPrompt", { name: communityName })}
                confirmPhrasePlaceholder={communityName}
                confirmLabel={
                    isDeleting ? t("hub.deleting") : t("hub.communitymanagesettings_254")
                }
                cancelLabel={t("hub.communitymanagesettings_253")}
                isLoading={isDeleting}
            />
        </>
    );
}
