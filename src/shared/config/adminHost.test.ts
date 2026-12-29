import { describe, expect, it } from "vitest";
import {
    getAdminAppUrl,
    getAdminTabRoutePath,
    getMainAppUrl,
    isAdminSubdomain,
    isMainProductionHost,
} from "./adminHost";

describe("adminHost helpers", () => {
    it("identifies admin subdomains accurately and rejects spoofed hosts", () => {
        expect(isAdminSubdomain("admin.ludon.games")).toBe(true);
        expect(isAdminSubdomain("ADMIN.LUDON.GAMES:443")).toBe(true);
        expect(isAdminSubdomain("admin.localhost")).toBe(true);
        expect(isAdminSubdomain("admin.localhost:3000")).toBe(true);

        expect(isAdminSubdomain("ludon.games")).toBe(false);
        expect(isAdminSubdomain("www.ludon.games")).toBe(false);
        expect(isAdminSubdomain("localhost")).toBe(false);
        expect(isAdminSubdomain("ludon-preview-b34ns-projects.vercel.app")).toBe(false);
        expect(isAdminSubdomain("admin.ludon.games.evil.com")).toBe(false);
        expect(isAdminSubdomain("evil-admin.ludon.games")).toBe(false);
    });

    it("identifies main production hosts only", () => {
        expect(isMainProductionHost("ludon.games")).toBe(true);
        expect(isMainProductionHost("www.ludon.games")).toBe(true);
        expect(isMainProductionHost("admin.ludon.games")).toBe(false);
        expect(isMainProductionHost("localhost")).toBe(false);
        expect(isMainProductionHost("ludon.vercel.app")).toBe(false);
    });

    it("resolves main app URL for both local admin.localhost and production", () => {
        expect(
            getMainAppUrl({
                hostname: "admin.localhost",
                protocol: "http:",
                port: "3000",
            })
        ).toBe("http://localhost:3000");
        expect(
            getMainAppUrl({
                hostname: "admin.ludon.games",
                protocol: "https:",
                port: "",
            })
        ).toBe("https://ludon.games");
    });

    it("builds canonical admin app URLs with optional tab query", () => {
        expect(getAdminAppUrl()).toBe("https://admin.ludon.games/");
        expect(getAdminAppUrl("reports")).toBe("https://admin.ludon.games/?tab=reports");
        expect(getAdminAppUrl("  ")).toBe("https://admin.ludon.games/");
    });

    it("maps admin tab route path based on active host", () => {
        expect(getAdminTabRoutePath("admin.ludon.games")).toBe("/");
        expect(getAdminTabRoutePath("admin.localhost")).toBe("/");
        expect(getAdminTabRoutePath("ludon.games")).toBe("/admin");
        expect(getAdminTabRoutePath("localhost")).toBe("/admin");
    });
});
