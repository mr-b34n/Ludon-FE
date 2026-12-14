import { describe, expect, it, vi } from "vitest";
import { validateAttachment, MAX_ATTACHMENT_SIZE } from "./postAttachmentLimits";
import {
    attachmentsToPostData,
    createAttachmentFromFile,
    postToEditableAttachments,
    prepareAttachmentsForSave,
} from "./postAttachments";

vi.mock("@/shared/api/client", () => ({
    isApiEnabled: () => false,
}));

describe("image-only postAttachments helpers", () => {
    it("accepts supported image formats up to 5MB and rejects non-image or oversized files", () => {
        const png = new File(["abc"], "shot.png", { type: "image/png" });
        expect(validateAttachment(png)).toBeNull();

        const pdf = new File(["%PDF"], "guide.pdf", { type: "application/pdf" });
        expect(validateAttachment(pdf)).toBeTruthy();

        const huge = new File([new Uint8Array(MAX_ATTACHMENT_SIZE + 1)], "huge.png", {
            type: "image/png",
        });
        expect(validateAttachment(huge)).toBeTruthy();
    });

    it("maps post images to image-only EditableAttachment items without kind field", () => {
        const editable = postToEditableAttachments({
            images: ["https://cdn.example.com/a.webp"],
        });
        expect(editable).toHaveLength(1);
        expect(editable[0].url).toBe("https://cdn.example.com/a.webp");
        expect("kind" in editable[0]).toBe(false);

        const mapped = attachmentsToPostData(editable);
        expect(mapped).toEqual({ images: ["https://cdn.example.com/a.webp"] });
        expect("files" in mapped).toBe(false);
    });

    it("creates image attachment from File and prepares image URLs only", async () => {
        const originalCreateObjectURL = URL.createObjectURL;
        URL.createObjectURL = vi.fn(() => "blob:http://localhost/test-img");
        try {
            const file = new File(["img"], "pic.webp", { type: "image/webp" });
            const item = createAttachmentFromFile(file);
            expect(item.name).toBe("pic.webp");
            expect("kind" in item).toBe(false);

            const prepared = await prepareAttachmentsForSave([
                {
                    id: "existing-1",
                    name: "a.webp",
                    url: "https://cdn.example.com/a.webp",
                    size: 100,
                    mimeType: "image/webp",
                },
            ]);
            expect(prepared).toEqual({ images: ["https://cdn.example.com/a.webp"] });
            expect("files" in prepared).toBe(false);
        } finally {
            URL.createObjectURL = originalCreateObjectURL;
        }
    });
});
