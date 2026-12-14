import { describe, it, expect } from "vitest";
import {
    extractAuthPayload,
    buildAuthUserFromProfile,
    extractAuthErrorMessage,
} from "./authSessionHelper";
import type { AuthLoginResponse } from "@/shared/api/types";
import type { AuthUser } from "../../types";

describe("authSessionHelper", () => {
    it("extracts tokens and user profile from top-level and nested response shapes", () => {
        const res = {
            accessToken: "acc-1",
            refreshToken: "ref-1",
            user: { id: "u1", username: "player1", email: "p1@ludon.gg" },
        } as unknown as AuthLoginResponse;

        const payload = extractAuthPayload(res);
        expect(payload.accessToken).toBe("acc-1");
        expect(payload.refreshToken).toBe("ref-1");
        expect(payload.userProfile?.username).toBe("player1");

        const nested = {
            data: {
                token: "acc-2",
                refresh_token: "ref-2",
                user: { id: "u2", username: "player2" },
            },
        } as unknown as AuthLoginResponse;
        const nestedPayload = extractAuthPayload(nested);
        expect(nestedPayload.accessToken).toBe("acc-2");
        expect(nestedPayload.refreshToken).toBe("ref-2");
        expect(nestedPayload.userProfile?.id).toBe("u2");
    });

    it("maps profile fields onto fallback AuthUser safely", () => {
        const fallback: AuthUser = {
            id: "tmp",
            email: "a@b.com",
            username: "a",
            name: "a",
            role: "user",
            isVerified: false,
        };
        const user = buildAuthUserFromProfile(
            { id: "real-1", username: "vanguard", avatarUrl: "https://cdn/av.webp", isEmailVerified: true, role: "admin" },
            fallback
        );
        expect(user.id).toBe("real-1");
        expect(user.username).toBe("vanguard");
        expect(user.avatarUrl).toBe("https://cdn/av.webp");
        expect(user.isVerified).toBe(true);
        expect(user.role).toBe("admin");
    });

    it("derives isVerified from emailVerifiedAt and preserves auth fields when nested profile is present", () => {
        const fallback: AuthUser = {
            id: "tmp",
            email: "a@b.com",
            username: "a",
            name: "a",
            role: "user",
            isVerified: true,
        };

        const verifiedUser = buildAuthUserFromProfile(
            {
                id: "real-2",
                email: "verified@ludon.gg",
                role: "admin",
                emailVerifiedAt: "2026-12-01T00:00:00.000Z",
                username: null,
                name: null,
                profile: {
                    id: "real-2",
                    username: "verified_gamer",
                    name: "Verified Gamer",
                    avatarUrl: "https://cdn/v.webp",
                },
            },
            fallback
        );
        expect(verifiedUser.isVerified).toBe(true);
        expect(verifiedUser.role).toBe("admin");
        expect(verifiedUser.username).toBe("verified_gamer");
        expect(verifiedUser.name).toBe("Verified Gamer");
        expect(verifiedUser.avatarUrl).toBe("https://cdn/v.webp");

        const unverifiedUser = buildAuthUserFromProfile(
            {
                id: "real-3",
                email: "unverified@ludon.gg",
                role: "user",
                emailVerifiedAt: null,
                username: "newbie",
            },
            fallback
        );
        expect(unverifiedUser.isVerified).toBe(false);
    });

    it("extracts readable error messages from Error, plain objects, and unknown values", () => {
        expect(extractAuthErrorMessage(new Error("Invalid credentials"), "fallback")).toBe("Invalid credentials");
        expect(extractAuthErrorMessage({ message: "Rate limited" }, "fallback")).toBe("Rate limited");
        expect(extractAuthErrorMessage(null, "fallback")).toBe("fallback");
    });
});
