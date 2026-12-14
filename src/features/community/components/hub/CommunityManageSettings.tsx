import { useTranslation } from "@/shared/hooks/useTranslate";
import { useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
    useCommunityMembersQuery,
    useDeleteCommunityMutation,
    useTransferCommunityOwnershipMutation,
    useUpdateCommunityMutation,
} from "@/shared/api/useQueries";
import { communitiesApi, extractMemberList, validateImageFile } from "@/shared/api";
import { uploadImageToR2 } from "@/shared/services/upload-service";
import { useTimedToast } from "../../utils/communityHelpers";
import {
    ImageCropperModal,
    TagsInput,
    SectionHeader,
    SettingRow,
    ConfirmDialog,
} from "@/shared/components/ui";
import { DEFAULT_BG, DEFAULT_GAME_LOGO } from "@/shared/constants/images";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    Lock as faLock,
    LockOpen as faUnlock,
    UserCheck as faUserCheck,
    Warning as faTriangleExclamation,
    Check as faCheck,
    X as faXmark,
    CheckCircle as faCircleCheck,
    Camera as faCamera,
} from "@phosphor-icons/react";
import { CommunityDangerZone } from "./CommunityDangerZone";

type BackendCommunityPrivacy = "public" | "private" | "invite_only";

interface CommunityManageSettingsProps {
    communityId?: string;
    communityName: string;
    communityDescription?: string;
    communitySlug?: string;
    communityTags?: string[];
    communityPrivacy?: string;
    communityLogo?: string;
    communityBackdrop?: string;
    membersCount?: number;
    gameName?: string;
    userRole?: string;
    onNavigateRules?: () => void;
}

function normalizePrivacy(raw?: string): BackendCommunityPrivacy {
    const val = (raw || "").toLowerCase();
    if (val === "private" || val === "approval") return "private";
    if (val === "invite_only" || val === "restricted") return "invite_only";
    return "public";
}

export const CommunityManageSettings = ({
    communityId,
    communityName,
    communityDescription = "",
    communitySlug = "",
    communityTags = [],
    communityPrivacy = "public",
    communityLogo = "",
    communityBackdrop = "",
    membersCount = 0,
    gameName = "",
    onNavigateRules,
}: CommunityManageSettingsProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const updateCommunityMutation = useUpdateCommunityMutation();
    const deleteCommunityMutation = useDeleteCommunityMutation();
    const transferOwnershipMutation = useTransferCommunityOwnershipMutation();

    // 1. REAL PERSISTED SETTINGS STATE
    const initialNormalizedTags = useMemo(
        () => communityTags.map((tag) => tag.trim()).filter(Boolean),
        [communityTags]
    );
    const [name, setName] = useState(communityName);
    const [description, setDescription] = useState(communityDescription);
    const [tags, setTags] = useState<string[]>(initialNormalizedTags);
    const [privacy, setPrivacy] = useState<BackendCommunityPrivacy>(
        normalizePrivacy(communityPrivacy)
    );
    const [logoPreview, setLogoPreview] = useState(communityLogo);
    const [backdropPreview, setBackdropPreview] = useState(communityBackdrop);
    const [nameError, setNameError] = useState(false);
    const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);
    const [cropTarget, setCropTarget] = useState<{
        kind: "logo" | "backdrop";
        rawSrc: string;
    } | null>(null);
    const [isUploadingMedia, setIsUploadingMedia] = useState<"logo" | "backdrop" | null>(null);
    const nameInputRef = useRef<HTMLInputElement>(null);
    const logoInputRef = useRef<HTMLInputElement>(null);
    const coverInputRef = useRef<HTMLInputElement>(null);

    const { message: toastMessage, isError: toastIsError, showToast, clearToast } = useTimedToast(3500);

    // Sync local form state when switching communities or receiving fresh server props
    const tagsKey = initialNormalizedTags.join(", ");
    const propsSyncKey = `${communityId ?? ""}\u0000${communityName}\u0000${communityDescription}\u0000${tagsKey}\u0000${communityPrivacy ?? ""}\u0000${communityLogo ?? ""}\u0000${communityBackdrop ?? ""}`;
    const [prevPropsSyncKey, setPrevPropsSyncKey] = useState(propsSyncKey);
    if (prevPropsSyncKey !== propsSyncKey) {
        setPrevPropsSyncKey(propsSyncKey);
        setName(communityName);
        setDescription(communityDescription);
        setTags(initialNormalizedTags);
        setPrivacy(normalizePrivacy(communityPrivacy));
        setLogoPreview(communityLogo);
        setBackdropPreview(communityBackdrop);
        setNameError(false);
    }

    const isDirty =
        name.trim() !== communityName.trim() ||
        description.trim() !== communityDescription.trim() ||
        tags.join(", ").trim() !== tagsKey.trim() ||
        privacy !== normalizePrivacy(communityPrivacy);

    const handleSelectMediaFile = (kind: "logo" | "backdrop", file?: File | null) => {
        if (!file) return;
        try {
            validateImageFile(file, kind === "logo" ? "community-logo" : "community-cover");
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : t("hub.toastUploadFailed");
            showToast(msg, true);
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setCropTarget({ kind, rawSrc: reader.result });
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSaveCroppedMedia = async (croppedDataUrl: string) => {
        if (!cropTarget || !communityId) return;
        const kind = cropTarget.kind;
        setCropTarget(null);
        setIsUploadingMedia(kind);
        try {
            const res = await fetch(croppedDataUrl);
            const blob = await res.blob();
            const file = new File([blob], `${kind}.webp`, { type: blob.type || "image/webp" });
            const uploaded = await uploadImageToR2({
                file,
                type: kind === "logo" ? "community-logo" : "community-cover",
                postId: communityId,
            });
            const uploadedUrl = uploaded.imageUrl || uploaded.url;
            if (!uploadedUrl) throw new Error(t("hub.uploadNoUrlError"));

            await updateCommunityMutation.mutateAsync({
                id: communityId,
                data: kind === "logo" ? { logo: uploadedUrl } : { backdrop: uploadedUrl },
            });
            if (kind === "logo") {
                setLogoPreview(uploadedUrl);
            } else {
                setBackdropPreview(uploadedUrl);
            }
            showToast(
                kind === "logo"
                    ? t("hub.toastLogoUpdated")
                    : t("hub.toastCoverUpdated")
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : t("hub.toastUploadFailed");
            showToast(msg, true);
        } finally {
            setIsUploadingMedia(null);
        }
    };

    // Real eligible members for ownership transfer
    const { data: membersData } = useCommunityMembersQuery(communityId || "");
    const transferCandidates = useMemo(() => {
        const items = extractMemberList(membersData);
        return items
            .filter((m) => m.role !== "owner" && m.status !== "banned" && m.status !== "pending")
            .map((m) => ({
                id: m.userId,
                label: m.user?.name || m.user?.displayName || m.user?.username || t("hub.memberWithId", { id: m.userId.slice(0, 6) }),
                handle: m.user?.username ? `@${m.user.username}` : "",
                role: m.role || "member",
            }));
    }, [membersData, t]);

    const handleSaveGeneral = async () => {
        if (!communityId) return;
        const trimmedName = name.trim();
        if (!trimmedName) {
            setNameError(true);
            nameInputRef.current?.focus();
            showToast(t("hub.toastNameEmpty"), true);
            return;
        }
        setNameError(false);
        const parsedTags = tags.map((tag) => tag.trim()).filter(Boolean);

        try {
            await updateCommunityMutation.mutateAsync({
                id: communityId,
                data: {
                    name: trimmedName,
                    description: description.trim(),
                    tags: parsedTags,
                    privacy,
                },
            });
            showToast(t("hub.communitymanagesettings_199"));
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : t("hub.toastSettingsSaveFailed");
            showToast(msg, true);
        }
    };

    // DANGER ZONE STATE
    const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
    const [transferTargetId, setTransferTargetId] = useState("");
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

    const handleConfirmTransfer = async () => {
        if (!communityId || !transferTargetId) {
            showToast(t("hub.toastSelectTransferMember"), true);
            return;
        }
        const target = transferCandidates.find((c) => c.id === transferTargetId);
        try {
            await transferOwnershipMutation.mutateAsync({
                communityId,
                newOwnerId: transferTargetId,
            });
            setIsTransferModalOpen(false);
            setTransferTargetId("");
            showToast(t("hub.toastOwnershipTransferred", { name: target?.label || t("hub.memberFallback") }));
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : t("hub.toastTransferFailed");
            showToast(msg, true);
        }
    };

    const handleConfirmDelete = async () => {
        if (!communityId) return;
        try {
            try {
                await communitiesApi.archive(communityId);
            } catch {
                // Ignore if already archived
            }
            await deleteCommunityMutation.mutateAsync(communityId);
            setIsDeleteModalOpen(false);
            showToast(t("hub.communitymanagesettings_202"));
            navigate({ to: "/community" });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : t("hub.toastDeleteFailed");
            showToast(msg, true);
        }
    };

    return (
        <div className="w-full flex flex-col gap-6 animate-fade-in text-text select-none pb-12">
            {/* Toast Feedback */}
            {toastMessage && (
                <div
                    className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between shadow-xs sticky top-0 z-40 border ${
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

            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
                <div>
                    <h2 className="text-lg font-extrabold text-text">
                        {t("hub.manageSettingsTitle")}
                    </h2>
                    <p className="text-xs text-text-muted mt-0.5">
                        {t("hub.manageSettingsDesc", { name: communityName })}
                    </p>
                </div>

                <button
                    type="button"
                    disabled={updateCommunityMutation.isPending}
                    onClick={handleSaveGeneral}
                    title={t("hub.saveChangesTooltip")}
                    className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto shadow-xs"
                >
                    <FontAwesomeIcon icon={faCheck} className="text-xs" />
                    <span>
                        {updateCommunityMutation.isPending
                            ? t("hub.saving")
                            : t("hub.communitymanagesettings_203")}
                    </span>
                </button>
            </div>

            {/* SECTION 1: GENERAL */}
            <div className="p-4 sm:p-5 rounded-2xl bg-surface-inner/60 border border-border/60 flex flex-col gap-4">
                <SectionHeader
                    title={t("hub.settingsSectionGeneral")}
                    icon={<span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Community Name */}
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-text-muted">
                            {t("hub.communitymanagesettings_204")}
                        </label>
                        <input
                            ref={nameInputRef}
                            type="text"
                            value={name}
                            onChange={(e) => {
                                setName(e.target.value);
                                if (nameError && e.target.value.trim()) setNameError(false);
                            }}
                            className={`h-9 px-3 rounded-xl bg-surface border text-xs text-text focus:outline-none transition-colors ${
                                nameError ? "border-rose-500 focus:border-rose-400" : "border-border/70 focus:border-primary/70"
                            }`}
                        />
                    </div>

                    {/* Linked Game (read-only) */}
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-text-muted">
                            {t("hub.communitymanagesettings_205")}
                        </label>
                        <div className="h-9 px-3 rounded-xl bg-surface/60 border border-border/50 text-xs text-text-muted flex items-center">
                            {gameName || "—"}
                        </div>
                    </div>

                    {/* Community URL Slug */}
                    <div className="flex flex-col gap-1.5 md:col-span-2">
                        <label className="text-xs font-semibold text-text-muted">
                            {t("hub.communitymanagesettings_206")}
                        </label>
                        <div className="h-9 px-3 rounded-xl bg-surface border border-border/60 text-xs text-text-muted flex items-center select-all">
                            <span className="text-text-faint">/community/</span>
                            <span className="text-text font-semibold">{communitySlug || communityId}</span>
                        </div>
                    </div>
                </div>

                {/* Description */}
                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-text-muted">
                        {t("hub.communitymanagesettings_207")}
                    </label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={3}
                        className="p-3 rounded-xl bg-surface border border-border/70 text-xs text-text focus:outline-none focus:border-primary/70 resize-none leading-relaxed transition-colors"
                    />
                </div>

                {/* Logo & Cover Upload (R2 + Cropper) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                            handleSelectMediaFile("logo", e.target.files?.[0]);
                            e.target.value = "";
                        }}
                    />
                    <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                            handleSelectMediaFile("backdrop", e.target.files?.[0]);
                            e.target.value = "";
                        }}
                    />

                    <SettingRow
                        variant="card"
                        className="p-3 sm:p-3 rounded-xl bg-surface border border-border/50"
                        icon={
                            <img
                                src={logoPreview || DEFAULT_GAME_LOGO}
                                alt={t("hub.logoPreviewAlt")}
                                className="w-10 h-10 rounded-xl object-cover bg-surface-inner"
                            />
                        }
                        iconClassName="w-10 h-10 bg-transparent overflow-hidden"
                        title={<span className="text-xs font-bold">{t("hub.logoLabel")}</span>}
                        description={<span className="text-[11px] text-text-faint">{t("hub.logoHint")}</span>}
                        control={
                            <button
                                type="button"
                                disabled={isUploadingMedia !== null}
                                onClick={() => logoInputRef.current?.click()}
                                className="px-3 py-1.5 rounded-lg bg-surface-hover/80 hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text-muted hover:text-text disabled:opacity-50 cursor-pointer flex items-center gap-1.5 transition-colors"
                            >
                                <FontAwesomeIcon icon={faCamera} className="text-xs" />
                                <span>
                                    {isUploadingMedia === "logo"
                                        ? t("hub.uploading")
                                        : t("hub.changeLogoBtn")}
                                </span>
                            </button>
                        }
                    />

                    <SettingRow
                        variant="card"
                        className="p-3 sm:p-3 rounded-xl bg-surface border border-border/50"
                        icon={
                            <img
                                src={backdropPreview || DEFAULT_BG}
                                alt={t("hub.coverPreviewAlt")}
                                className="w-16 h-10 rounded-xl object-cover bg-surface-inner"
                            />
                        }
                        iconClassName="w-16 h-10 bg-transparent overflow-hidden"
                        title={<span className="text-xs font-bold">{t("hub.coverBannerLabel")}</span>}
                        description={<span className="text-[11px] text-text-faint">{t("hub.coverBannerHint")}</span>}
                        control={
                            <button
                                type="button"
                                disabled={isUploadingMedia !== null}
                                onClick={() => coverInputRef.current?.click()}
                                className="px-3 py-1.5 rounded-lg bg-surface-hover/80 hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text-muted hover:text-text disabled:opacity-50 cursor-pointer flex items-center gap-1.5 transition-colors"
                            >
                                <FontAwesomeIcon icon={faCamera} className="text-xs" />
                                <span>
                                    {isUploadingMedia === "backdrop"
                                        ? t("hub.uploading")
                                        : t("hub.changeCoverBtn")}
                                </span>
                            </button>
                        }
                    />
                </div>
            </div>

            {/* SECTION 2: DISCOVERY TAGS */}
            <div className="p-4 sm:p-5 rounded-2xl bg-surface-inner/60 border border-border/60 flex flex-col gap-3">
                <SectionHeader
                    title={t("hub.settingsSectionDiscovery")}
                    icon={<span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                />

                <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-text-muted">
                        {t("hub.communitymanagesettings_212")}
                    </label>
                    <TagsInput
                        tags={tags}
                        onChange={setTags}
                        placeholder={t("hub.tagsPlaceholder")}
                        className="min-h-9 px-3 py-1.5 rounded-xl bg-surface border border-border/70 focus-within:border-primary/70 transition-colors"
                    />
                </div>
            </div>

            {/* SECTION 3: MEMBERSHIP & PRIVACY */}
            <div className="p-4 sm:p-5 rounded-2xl bg-surface-inner/60 border border-border/60 flex flex-col gap-3">
                <SectionHeader
                    title={t("hub.settingsSectionPrivacy")}
                    icon={<span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                    {/* PUBLIC */}
                    <div
                        onClick={() => setPrivacy("public")}
                        className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-1.5 ${
                            privacy === "public"
                                ? "bg-primary/10 border-primary shadow-xs"
                                : "bg-surface border-border/60 hover:bg-surface-hover/50"
                        }`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-text flex items-center gap-1.5">
                                <FontAwesomeIcon icon={faUnlock} className="text-xs text-emerald-500" />
                                <span>{t("hub.privacyOpen")}</span>
                            </span>
                            {privacy === "public" && (
                                <FontAwesomeIcon icon={faCheck} className="text-primary text-xs" />
                            )}
                        </div>
                        <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                            {t("hub.communitymanagesettings_218")}
                        </p>
                    </div>

                    {/* PRIVATE (APPROVAL REQUIRED) */}
                    <div
                        onClick={() => setPrivacy("private")}
                        className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-1.5 ${
                            privacy === "private"
                                ? "bg-primary/10 border-primary shadow-xs"
                                : "bg-surface border-border/60 hover:bg-surface-hover/50"
                        }`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-text flex items-center gap-1.5">
                                <FontAwesomeIcon icon={faUserCheck} className="text-xs text-amber-500" />
                                <span>{t("hub.privacyApproval")}</span>
                            </span>
                            {privacy === "private" && (
                                <FontAwesomeIcon icon={faCheck} className="text-primary text-xs" />
                            )}
                        </div>
                        <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                            {t("hub.communitymanagesettings_219")}
                        </p>
                    </div>

                    {/* INVITE_ONLY (RESTRICTED) */}
                    <div
                        onClick={() => setPrivacy("invite_only")}
                        className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-1.5 ${
                            privacy === "invite_only"
                                ? "bg-primary/10 border-primary shadow-xs"
                                : "bg-surface border-border/60 hover:bg-surface-hover/50"
                        }`}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-text flex items-center gap-1.5">
                                <FontAwesomeIcon icon={faLock} className="text-xs text-rose-500" />
                                <span>{t("hub.privacyRestricted")}</span>
                            </span>
                            {privacy === "invite_only" && (
                                <FontAwesomeIcon icon={faCheck} className="text-primary text-xs" />
                            )}
                        </div>
                        <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                            {t("hub.communitymanagesettings_220")}
                        </p>
                    </div>
                </div>
            </div>

            {/* SECTION 4: COMMUNITY RULES */}
            <div className="p-4 sm:p-5 rounded-2xl bg-surface-inner/60 border border-border/60 flex flex-col gap-4">
                <SectionHeader
                    title={t("hub.manageRulesTitle")}
                    icon={<span className="w-1.5 h-1.5 rounded-full bg-primary" />}
                />

                <SettingRow
                    variant="card"
                    className="p-3.5 sm:p-3.5 rounded-xl bg-surface border border-border/60"
                    title={<span className="text-xs font-bold">{t("hub.manageRulesCardTitle")}</span>}
                    description={t("hub.manageRulesCardDesc")}
                    control={
                        <button
                            type="button"
                            onClick={() => {
                                if (isDirty) {
                                    setIsDiscardConfirmOpen(true);
                                    return;
                                }
                                onNavigateRules?.();
                            }}
                            className="px-4 py-1.5 rounded-xl bg-surface-inner hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text transition-colors cursor-pointer shrink-0"
                        >
                            {t("hub.editRulesBtn")}
                        </button>
                    }
                />
            </div>

            {/* SECTION 5: DANGER ZONE & CONFIRMATION MODALS */}
            <CommunityDangerZone
                communityName={communityName}
                membersCount={membersCount}
                t={t}
                transferCandidates={transferCandidates}
                isTransferModalOpen={isTransferModalOpen}
                transferTargetId={transferTargetId}
                isTransferring={transferOwnershipMutation.isPending}
                onOpenTransferModal={() => setIsTransferModalOpen(true)}
                onCloseTransferModal={() => {
                    setIsTransferModalOpen(false);
                    setTransferTargetId("");
                }}
                onTransferTargetChange={setTransferTargetId}
                onConfirmTransfer={handleConfirmTransfer}
                isDeleteModalOpen={isDeleteModalOpen}
                isDeleting={deleteCommunityMutation.isPending}
                onOpenDeleteModal={() => setIsDeleteModalOpen(true)}
                onCloseDeleteModal={() => setIsDeleteModalOpen(false)}
                onConfirmDelete={handleConfirmDelete}
            />

            <ConfirmDialog
                isOpen={isDiscardConfirmOpen}
                onClose={() => setIsDiscardConfirmOpen(false)}
                onConfirm={() => {
                    setIsDiscardConfirmOpen(false);
                    onNavigateRules?.();
                }}
                title={t("hub.manageRulesTitle")}
                description={t("hub.confirmDiscardUnsaved", {
                    defaultValue: "Bạn có thay đổi chưa lưu. Rời khỏi trang cài đặt?",
                })}
                confirmLabel={t("common.confirm", { defaultValue: "Xác nhận" })}
                cancelLabel={t("common.cancel", { defaultValue: "Hủy" })}
                variant="security"
            />
            {/* IMAGE CROPPER MODAL */}
            {cropTarget && (
                <ImageCropperModal
                    rawImageSrc={cropTarget.rawSrc}
                    aspectRatio={cropTarget.kind === "logo" ? 1 : 16 / 9}
                    outputWidth={cropTarget.kind === "logo" ? 512 : 1600}
                    title={
                        cropTarget.kind === "logo"
                            ? t("hub.cropLogoTitle")
                            : t("hub.cropCoverTitle")
                    }
                    onClose={() => setCropTarget(null)}
                    onSave={handleSaveCroppedMedia}
                />
            )}
        </div>
    );
};
