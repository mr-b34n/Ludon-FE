import { useRef, useState, type ReactNode } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Image as faImage, X as faXmark } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { createAttachmentFromFile, revokeAttachmentUrl, type EditableAttachment } from "../helpers/postAttachments";
import { formatFileSize, IMAGE_ACCEPT, MAX_ATTACHMENT_SIZE, MAX_IMAGES, validateAttachment } from "../helpers/postAttachmentLimits";

interface AttachmentPickerProps {
    attachments: EditableAttachment[];
    onChange: (attachments: EditableAttachment[]) => void;
    showToolbar?: boolean;
    compactToolbar?: boolean;
    toolbarTrailing?: ReactNode;
    className?: string;
}

export function AttachmentPicker({
    attachments,
    onChange,
    showToolbar = true,
    compactToolbar = false,
    toolbarTrailing,
    className = "",
}: AttachmentPickerProps) {
    const { t } = useTranslation();
    const [error, setError] = useState<string | null>(null);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const createdUrlsRef = useRef<Set<string>>(new Set());

    const imageCount = attachments.length;

    if (attachments.length === 0 && error !== null) {
        setError(null);
    }

    const addImages = (files: FileList | null) => {
        if (!files || files.length === 0) return;

        const list = Array.from(files);
        const remaining = MAX_IMAGES - imageCount;

        if (remaining <= 0) {
            setError(t("post.attachment.maxImages", { max: MAX_IMAGES }));
            return;
        }

        const next = [...attachments];
        let added = 0;

        for (const file of list) {
            if (added >= remaining) {
                setError(t("post.attachment.onlyImagesAllowed", { max: MAX_IMAGES }));
                break;
            }

            const validationError = validateAttachment(file);
            if (validationError) {
                setError(validationError);
                continue;
            }

            const attachment = createAttachmentFromFile(file);
            createdUrlsRef.current.add(attachment.url);
            next.push(attachment);
            added++;
            setError(null);
        }

        if (added > 0) onChange(next);
    };

    const removeAttachment = (id: string) => {
        const target = attachments.find((a) => a.id === id);
        if (target && createdUrlsRef.current.has(target.url)) {
            revokeAttachmentUrl(target.url);
            createdUrlsRef.current.delete(target.url);
        }
        onChange(attachments.filter((a) => a.id !== id));
        setError(null);
    };

    return (
        <div className={`flex flex-col gap-2 ${className}`}>
            <input
                ref={imageInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                className="hidden"
                onChange={(e) => {
                    addImages(e.target.files);
                    e.target.value = "";
                }}
            />

            {attachments.length > 0 && (
                <div className="flex flex-row gap-2 flex-wrap">
                    {attachments.map((img) => (
                        <div key={img.id} className="relative group">
                            <img
                                src={img.url}
                                alt={img.name}
                                className="w-20 h-20 object-cover rounded-xl border border-border"
                            />
                            <button
                                type="button"
                                onClick={() => removeAttachment(img.id)}
                                className="absolute -top-1.5 -right-1.5 w-5 h-5 flex items-center justify-center rounded-full bg-surface border border-border text-text-muted hover:text-accent-500 hover:border-accent-500/50 shadow-sm cursor-pointer"
                                title={t("post.removeImage")}
                            >
                                <FontAwesomeIcon icon={faXmark} className="text-[10px]" />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {error && (
                <p className="text-xs text-accent-500 font-medium">{error}</p>
            )}

            <div
                className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    showToolbar
                        ? "grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0 pointer-events-none"
                }`}
                aria-hidden={!showToolbar}
            >
                <div className={`min-h-0 ${showToolbar ? "overflow-visible" : "overflow-hidden"}`}>
                    <div className="flex flex-row items-center justify-between gap-2">
                        <div className="flex flex-row items-center gap-1 min-w-0">
                            <button
                                type="button"
                                onClick={() => imageInputRef.current?.click()}
                                disabled={imageCount >= MAX_IMAGES || !showToolbar}
                                tabIndex={showToolbar ? 0 : -1}
                                title={t("post.attachment.addImageTitle", { max: MAX_IMAGES, size: formatFileSize(MAX_ATTACHMENT_SIZE) })}
                                className="w-8 h-8 flex items-center justify-center rounded-full text-text-muted hover:bg-surface-hover hover:text-primary transition-colors duration-150 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                                <FontAwesomeIcon icon={faImage} className="text-[15px]" />
                            </button>
                            {!compactToolbar && (
                                <span className="text-[10px] text-text-faint ml-1 truncate">
                                    {t("post.attachment.imageLimitsHint", {
                                        size: formatFileSize(MAX_ATTACHMENT_SIZE),
                                        maxImages: MAX_IMAGES,
                                        defaultValue: `Images only · Max ${MAX_IMAGES} · ${formatFileSize(MAX_ATTACHMENT_SIZE)}/image`,
                                    })}
                                </span>
                            )}
                        </div>
                        {toolbarTrailing}
                    </div>
                </div>
            </div>
        </div>
    );
}
