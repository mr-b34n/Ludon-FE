import { useEffect, useState } from "react";
import {
    Copy,
    DownloadSimple,
    Image as ImageIcon,
    Link as LinkIcon,
    ShareNetwork,
    WarningCircle,
} from "@phosphor-icons/react";
import { Spinner } from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { toast } from "@/shared/store/useToastStore";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import {
    renderGamerPassportCanvas,
    type PassportCardRenderData,
} from "./passportCanvasRenderer";

export interface ShareProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
    data: PassportCardRenderData;
    t: TranslateFn;
}

interface RenderState {
    cycle: number;
    data: PassportCardRenderData;
    blob: Blob | null;
    url: string | null;
    error: boolean;
}

function getSafeDownloadUsername(username: string): string {
    const clean = username
        .trim()
        .replace(/^@+/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "-");
    return clean || "gamer";
}

async function copyTextToClipboard(text: string): Promise<boolean> {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
    }
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
}

export function ShareProfileModal({
    isOpen,
    onClose,
    data,
    t,
}: ShareProfileModalProps) {
    const [renderState, setRenderState] = useState<RenderState | null>(null);
    const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
    const [openCycle, setOpenCycle] = useState(0);
    if (isOpen !== prevIsOpen) {
        setPrevIsOpen(isOpen);
        if (isOpen) {
            setOpenCycle((c) => c + 1);
        } else {
            setRenderState(null);
        }
    }

    const canCopyImage =
        typeof ClipboardItem !== "undefined" &&
        typeof navigator !== "undefined" &&
        Boolean(navigator.clipboard?.write);

    useEffect(() => {
        if (!isOpen) return;

        let cancelled = false;
        let objectUrl: string | null = null;
        const cycle = openCycle;

        renderGamerPassportCanvas(data)
            .then((blob) => {
                if (cancelled) return;
                objectUrl = URL.createObjectURL(blob);
                setRenderState({
                    cycle,
                    data,
                    blob,
                    url: objectUrl,
                    error: false,
                });
            })
            .catch(() => {
                if (cancelled) return;
                setRenderState({
                    cycle,
                    data,
                    blob: null,
                    url: null,
                    error: true,
                });
            });

        return () => {
            cancelled = true;
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [isOpen, data, openCycle]);

    const currentResult =
        isOpen && renderState?.data === data && renderState?.cycle === openCycle
            ? renderState
            : null;
    const isGenerating = isOpen && !currentResult;
    const hasPreviewError = Boolean(currentResult?.error);
    const previewUrl = currentResult?.url ?? null;
    const cardBlob = currentResult?.blob ?? null;

    const handleCopyLink = async () => {
        try {
            const ok = await copyTextToClipboard(data.profileUrl);
            if (ok) {
                toast.success(
                    t("profile.share.linkCopied", {
                        defaultValue: "Profile link copied!",
                    })
                );
            } else {
                toast.error(
                    t("profile.share.copyError", {
                        defaultValue: "Could not copy. Please try again.",
                    })
                );
            }
        } catch {
            toast.error(
                t("profile.share.copyError", {
                    defaultValue: "Could not copy. Please try again.",
                })
            );
        }
    };

    const handleDownloadPng = () => {
        if (!previewUrl) return;
        const link = document.createElement("a");
        link.href = previewUrl;
        link.download = `ludon-${getSafeDownloadUsername(data.username)}-passport.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success(
            t("profile.share.downloaded", {
                defaultValue: "Gamer passport PNG downloaded!",
            })
        );
    };

    const handleCopyImage = async () => {
        if (!canCopyImage || !cardBlob) return;
        try {
            await navigator.clipboard.write([
                new ClipboardItem({ "image/png": cardBlob }),
            ]);
            toast.success(
                t("profile.share.imageCopied", {
                    defaultValue: "Card image copied to clipboard!",
                })
            );
        } catch {
            toast.error(
                t("profile.share.copyError", {
                    defaultValue: "Could not copy. Please try again.",
                })
            );
        }
    };

    return (
        <AppModal
            isOpen={isOpen}
            onClose={onClose}
            title={t("profile.share.modalTitle", {
                defaultValue: "Share Gamer Passport",
            })}
            subtitle={t("profile.share.modalSubtitle", {
                defaultValue: "Copy your link or export a PNG card to share anywhere.",
            })}
            icon={<ShareNetwork weight="duotone" className="size-5 text-primary" />}
            maxWidth="2xl"
            footer={
                <div className="w-full flex flex-wrap items-center justify-end gap-2.5">
                    <button
                        type="button"
                        onClick={() => void handleCopyLink()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-hover text-text text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <LinkIcon weight="bold" className="size-3.5 text-primary" />
                        <span>
                            {t("profile.share.copyLink", {
                                defaultValue: "Copy Link",
                            })}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => void handleCopyImage()}
                        disabled={!canCopyImage || !cardBlob || isGenerating}
                        title={
                            !canCopyImage
                                ? t("profile.share.copyImageUnsupported", {
                                      defaultValue: "Copying images is not supported in this browser.",
                                  })
                                : undefined
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface hover:bg-surface-hover disabled:opacity-50 disabled:cursor-not-allowed text-text text-xs font-semibold transition-colors cursor-pointer"
                    >
                        {canCopyImage ? (
                            <ImageIcon weight="bold" className="size-3.5 text-emerald-400" />
                        ) : (
                            <Copy weight="bold" className="size-3.5 text-text-muted" />
                        )}
                        <span>
                            {t("profile.share.copyImage", {
                                defaultValue: "Copy Image",
                            })}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={handleDownloadPng}
                        disabled={!previewUrl || isGenerating}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                        <DownloadSimple weight="bold" className="size-3.5" />
                        <span>
                            {t("profile.share.downloadPng", {
                                defaultValue: "Download PNG",
                            })}
                        </span>
                    </button>
                </div>
            }
        >
            <div className="flex flex-col gap-3">
                <div className="relative w-full aspect-[1200/630] rounded-xl overflow-hidden bg-surface-inner ring-1 ring-border-subtle flex items-center justify-center">
                    {isGenerating && (
                        <div className="flex flex-col items-center gap-2.5 text-text-muted animate-pulse">
                            <Spinner size={24} className="text-primary" />
                            <span className="text-xs font-medium">
                                {t("profile.share.generatingPreview", {
                                    defaultValue: "Generating passport preview...",
                                })}
                            </span>
                        </div>
                    )}

                    {hasPreviewError && (
                        <div className="px-6 flex flex-col items-center gap-2 text-center text-text-muted">
                            <WarningCircle weight="duotone" className="size-8 text-accent-400" />
                            <p className="text-xs font-medium leading-relaxed max-w-sm">
                                {t("profile.share.previewError", {
                                    defaultValue:
                                        "Could not generate card preview, but you can still copy the profile link.",
                                })}
                            </p>
                        </div>
                    )}

                    {previewUrl && !isGenerating && !hasPreviewError && (
                        <img
                            src={previewUrl}
                            alt={t("profile.share.modalTitle", {
                                defaultValue: "Share Gamer Passport",
                            })}
                            className="w-full h-full object-cover"
                        />
                    )}
                </div>

                <div className="px-3.5 py-2 rounded-xl bg-surface-inner flex items-center justify-between gap-2 min-w-0">
                    <span className="text-xs font-mono text-text-muted truncate">
                        {data.profileUrl}
                    </span>
                    <button
                        type="button"
                        onClick={() => void handleCopyLink()}
                        aria-label={t("profile.share.copyLink", {
                            defaultValue: "Copy Link",
                        })}
                        className="shrink-0 p-1 rounded-lg hover:bg-surface-hover text-text-muted hover:text-text transition-colors cursor-pointer"
                    >
                        <Copy className="size-3.5" />
                    </button>
                </div>
            </div>
        </AppModal>
    );
}
