import { describe, expect, it } from "vitest";
import {
    buildProfileShareUrl,
    extractInitials,
    formatCompactHours,
} from "./passportCanvasRenderer";

describe("passportCanvasRenderer helpers", () => {
    describe("buildProfileShareUrl", () => {
        it("prefers @username with the provided origin", () => {
            expect(buildProfileShareUrl("bean", "user-123", "https://ludon.games")).toBe(
                "https://ludon.games/profile/@bean"
            );
        });

        it("strips duplicate leading @ characters from username", () => {
            expect(buildProfileShareUrl("@@bean", "user-123", "https://ludon.games")).toBe(
                "https://ludon.games/profile/@bean"
            );
            expect(buildProfileShareUrl("  @minhanh ", "user-123", "https://ludon.games")).toBe(
                "https://ludon.games/profile/@minhanh"
            );
        });

        it("strips trailing slashes on origin", () => {
            expect(buildProfileShareUrl("bean", "user-123", "https://ludon.games///")).toBe(
                "https://ludon.games/profile/@bean"
            );
            expect(buildProfileShareUrl(null, "user-123", "http://localhost:3000/")).toBe(
                "http://localhost:3000/profile/user-123"
            );
        });

        it("falls back to userId when username is empty or only @", () => {
            expect(buildProfileShareUrl("", "user-123", "https://ludon.games")).toBe(
                "https://ludon.games/profile/user-123"
            );
            expect(buildProfileShareUrl("   ", "user-123", "https://ludon.games")).toBe(
                "https://ludon.games/profile/user-123"
            );
            expect(buildProfileShareUrl("@@", "user-123", "https://ludon.games")).toBe(
                "https://ludon.games/profile/user-123"
            );
            expect(buildProfileShareUrl(null, "user-456", "https://ludon.games")).toBe(
                "https://ludon.games/profile/user-456"
            );
        });

        it("falls back to /profile/me when both username and userId are missing", () => {
            expect(buildProfileShareUrl(null, null, "https://ludon.games")).toBe(
                "https://ludon.games/profile/me"
            );
            expect(buildProfileShareUrl("", "   ", "https://ludon.games/")).toBe(
                "https://ludon.games/profile/me"
            );
        });

        it("defaults origin to https://ludon.games when omitted outside a browser", () => {
            expect(buildProfileShareUrl("bean", "user-123")).toBe(
                "https://ludon.games/profile/@bean"
            );
        });
    });

    describe("extractInitials", () => {
        it("returns first letters of first and last word for 2+ words", () => {
            expect(extractInitials("Minh Anh")).toBe("MA");
            expect(extractInitials("Nguyen Van A")).toBe("NA");
            expect(extractInitials("  minh   van   anh  ")).toBe("MA");
        });

        it("returns first two characters uppercased for a single word", () => {
            expect(extractInitials("Bean")).toBe("BE");
            expect(extractInitials("a")).toBe("A");
        });

        it("falls back to username with leading @ stripped when name is empty", () => {
            expect(extractInitials("", "@bean")).toBe("BE");
            expect(extractInitials("   ", "@@alpha")).toBe("AL");
            expect(extractInitials(null, "@minh anh")).toBe("MA");
        });

        it("returns LG when both name and username are empty or missing", () => {
            expect(extractInitials("", "")).toBe("LG");
            expect(extractInitials("   ", "@@")).toBe("LG");
            expect(extractInitials(null, undefined)).toBe("LG");
        });

        it("does not split emoji surrogate pairs", () => {
            expect(extractInitials("🔥Bean")).toBe("🔥B");
            expect(extractInitials("🎮 Player")).toBe("🎮P");
        });
    });

    describe("formatCompactHours", () => {
        it("formats zero, small, and large numbers with en-US grouping", () => {
            expect(formatCompactHours(0)).toBe("0h");
            expect(formatCompactHours(42)).toBe("42h");
            expect(formatCompactHours(1240)).toBe("1,240h");
        });

        it("rounds fractional hours cleanly", () => {
            expect(formatCompactHours(12.4)).toBe("12h");
            expect(formatCompactHours(12.6)).toBe("13h");
        });

        it("clamps negative and non-finite values to 0h", () => {
            expect(formatCompactHours(-10)).toBe("0h");
            expect(formatCompactHours(Number.NaN)).toBe("0h");
            expect(formatCompactHours(Number.POSITIVE_INFINITY)).toBe("0h");
            expect(formatCompactHours(Number.NEGATIVE_INFINITY)).toBe("0h");
        });
    });
});
