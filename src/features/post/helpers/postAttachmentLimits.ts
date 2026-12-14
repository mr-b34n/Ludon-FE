import { translate } from "@/shared/hooks/useTranslate";

export const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGES = 4;

export const IMAGE_ACCEPT = "image/jpeg,image/png,image/gif,image/webp";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

export function formatFileSize(bytes: number): string {
    if (bytes <= 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateAttachment(file: File): string | null {
    if (file.size > MAX_ATTACHMENT_SIZE) {
        return translate("post.attachment.exceedsSize", {
            name: file.name,
            size: formatFileSize(file.size),
        });
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        return translate("post.attachment.unsupportedImage", { name: file.name });
    }

    return null;
}

export function isBlobUrl(url: string): boolean {
    return url.startsWith("blob:");
}
