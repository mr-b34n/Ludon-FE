import type { PostData } from "../types";
import { isApiEnabled } from "@/shared/api/client";
import { uploadImageToR2 } from "@/shared/services/upload-service";
import { isBlobUrl } from "./postAttachmentLimits";

export interface EditableAttachment {
    id: string;
    name: string;
    url: string;
    size: number;
    mimeType: string;
}

export function postToEditableAttachments(post: Pick<PostData, "images">): EditableAttachment[] {
    return (post.images ?? []).map((url, index) => ({
        id: `existing-image-${index}`,
        name: `image-${index + 1}.jpg`,
        url,
        size: 0,
        mimeType: "image/jpeg",
    }));
}

export function attachmentsToPostData(attachments: EditableAttachment[]): {
    images: string[];
} {
    return {
        images: attachments.map((a) => a.url),
    };
}

export function createAttachmentFromFile(file: File): EditableAttachment {
    return {
        id: `image-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        url: URL.createObjectURL(file),
        size: file.size,
        mimeType: file.type || "image/jpeg",
    };
}

export function revokeAttachmentUrl(url: string) {
    if (url.startsWith("blob:")) {
        URL.revokeObjectURL(url);
    }
}

export function revokeAttachmentUrls(attachments: EditableAttachment[]) {
    attachments.forEach((a) => revokeAttachmentUrl(a.url));
}

async function blobUrlToDataUrl(blobUrl: string): Promise<string> {
    const response = await fetch(blobUrl);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("Failed to read attachment"));
        reader.readAsDataURL(blob);
    });
}

async function resolveAttachmentUrl(attachment: EditableAttachment): Promise<string> {
    if (isBlobUrl(attachment.url)) {
        if (isApiEnabled()) {
            const response = await fetch(attachment.url);
            const blob = await response.blob();
            const file = new File([blob], attachment.name || "post-image.jpg", {
                type: attachment.mimeType || blob.type || "image/jpeg",
            });
            const uploaded = await uploadImageToR2({ file, type: "post" });
            const resolved = uploaded.imageUrl || uploaded.url;
            if (!resolved || !/^https?:\/\//i.test(resolved)) {
                throw new Error("Failed to resolve uploaded image URL");
            }
            return resolved;
        }
        return blobUrlToDataUrl(attachment.url);
    }
    return attachment.url;
}

export async function prepareAttachmentsForSave(attachments: EditableAttachment[]): Promise<{
    images: string[];
}> {
    const images: string[] = [];

    for (const attachment of attachments) {
        const url = await resolveAttachmentUrl(attachment);
        images.push(url);
    }

    return { images };
}
