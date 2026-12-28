import { describe, expect, it } from "vitest";
import {
    parsePatchNoteContent,
    slicePatchNotePreview,
    splitTextWithUrls,
} from "./patchNoteFormatter";

describe("patchNoteFormatter", () => {
    it("parses concatenated Hollow Knight patch notes into a heading and 8 readable list items without losing words", () => {
        const raw =
            "Patch NotesAdded Traditional Chinese translationFixed low audio volume when navigating the inventory.Fixed alignment for text to not overlap when a wide square key (shift/space/etc) is bound to an action.Fixed overcharmed notches being unintentionally removed in a specific instance.Fixed Radiance's orb attack hitbox lingering slightly longer than intended if the orb expires in the air.Fixed Mawlurks being pushable by Infected Balloons.Fixed Mantis Traitors being damagable while underground.Fixed Journal notification icons sometimes not appearing, and occasionally displaying the incorrect icon.";

        const blocks = parsePatchNoteContent(raw);
        expect(blocks).toHaveLength(2);
        expect(blocks[0]).toEqual({ type: "heading", text: "Patch Notes" });
        expect(blocks[1].type).toBe("list");
        if (blocks[1].type === "list") {
            expect(blocks[1].items).toHaveLength(8);
            expect(blocks[1].items[0]).toBe("Added Traditional Chinese translation");
            expect(blocks[1].items[1]).toBe("Fixed low audio volume when navigating the inventory.");
            expect(blocks[1].items[7]).toBe(
                "Fixed Journal notification icons sometimes not appearing, and occasionally displaying the incorrect icon."
            );
        }
    });

    it("does not split normal prose on periods, abbreviations, or version numbers", () => {
        const prose =
            "Updated on Feb. 5 to v1.5.12620 for Steam Deck and ultrawide monitors. Fixed edge cases are detailed in the changelog. Enjoy Hallownest!";

        const blocks = parsePatchNoteContent(prose);
        expect(blocks).toEqual([{ type: "paragraph", text: prose }]);
    });

    it("parses HTML headings, lists, and paragraphs safely without raw tags", () => {
        const html =
            "<h3>Bug Fixes</h3><ul><li>Fixed <strong>boss</strong> crash &amp; audio lag</li><li>Restored save slot</li></ul><p>Check out <em>v1.5</em> today.</p>";

        const blocks = parsePatchNoteContent(html);
        expect(blocks).toEqual([
            { type: "heading", text: "Bug Fixes" },
            { type: "list", items: ["Fixed boss crash & audio lag", "Restored save slot"] },
            { type: "paragraph", text: "Check out v1.5 today." },
        ]);
    });

    it("parses markdown/bulleted plain text with section labels", () => {
        const text = "Improvements:\n- Better 21:9 support\n- Faster load times\n\nThank you for playing.";
        const blocks = parsePatchNoteContent(text);
        expect(blocks).toEqual([
            { type: "heading", text: "Improvements" },
            { type: "list", items: ["Better 21:9 support", "Faster load times"] },
            { type: "paragraph", text: "Thank you for playing." },
        ]);
    });

    it("truncates long lists at 4 items and leaves short notes untouched", () => {
        const longBlocks = parsePatchNoteContent(
            "Patch Notes\n- Item 1\n- Item 2\n- Item 3\n- Item 4\n- Item 5\n- Item 6"
        );
        const preview = slicePatchNotePreview(longBlocks);
        expect(preview.isTruncated).toBe(true);
        expect(preview.visibleBlocks).toEqual([
            { type: "heading", text: "Patch Notes" },
            { type: "list", items: ["Item 1", "Item 2", "Item 3", "Item 4"] },
        ]);

        const shortBlocks = parsePatchNoteContent("Quick hotfix for audio playback.");
        const shortPreview = slicePatchNotePreview(shortBlocks);
        expect(shortPreview.isTruncated).toBe(false);
        expect(shortPreview.visibleBlocks).toEqual(shortBlocks);
    });

    it("splits inline URLs cleanly without swallowing trailing sentence punctuation", () => {
        const parts = splitTextWithUrls(
            "Read the full article here: https://www.gamingonlinux.com/2026/02/hollow-knight/."
        );
        expect(parts).toEqual([
            { type: "text", value: "Read the full article here: " },
            { type: "url", value: "https://www.gamingonlinux.com/2026/02/hollow-knight/" },
            { type: "text", value: "." },
        ]);
    });
});
