import { afterEach, describe, expect, it, vi } from "vitest";
import type { SteamCallbackErrorReason } from "@/shared/api/types/auth.types";
import {
    buildSteamArtworkCandidates,
    buildSteamInitRedirectPath,
    classifySteamLinkInitError,
    formatSteamPlaytimeHours,
    getDismissedSteamBannerKey,
    getSteamCallbackToastDescriptor,
    getSteamGameArtworkUrl,
    getSteamGameIconCandidates,
    getSteamGameIconUrl,
    isLowResSteamIconUrl,
    isSafeSteamRedirectUrl,
    isSteamBannerDismissed,
    parseSteamCallbackParams,
    setSteamBannerDismissed,
    stripSteamCallbackParams,
} from "./steamLinkHelpers";

describe("steamLinkHelpers", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe("parseSteamCallbackParams", () => {
        it("parses linked callback params with steamId", () => {
            expect(
                parseSteamCallbackParams("?tab=games&steam=linked&steamId=76561199309533416")
            ).toEqual({
                status: "linked",
                steamId: "76561199309533416",
            });
        });

        it("parses linked callback params without steamId", () => {
            expect(parseSteamCallbackParams("?steam=linked")).toEqual({
                status: "linked",
            });
        });

        it("parses error callback params with reason", () => {
            expect(parseSteamCallbackParams("?steam=error&reason=already_linked")).toEqual({
                status: "error",
                reason: "already_linked",
            });
        });

        it("returns null when steam param is absent or unrecognized", () => {
            expect(parseSteamCallbackParams("")).toBeNull();
            expect(parseSteamCallbackParams("?tab=games")).toBeNull();
            expect(parseSteamCallbackParams("?steam=pending")).toBeNull();
        });
    });

    describe("stripSteamCallbackParams", () => {
        it("removes steam, steamId, and reason while preserving other params", () => {
            expect(
                stripSteamCallbackParams("?tab=games&steam=linked&steamId=123&reason=foo")
            ).toBe("?tab=games");
        });

        it("returns empty string when no other params remain", () => {
            expect(stripSteamCallbackParams("?steam=error&reason=invalid_state")).toBe("");
            expect(stripSteamCallbackParams("")).toBe("");
        });
    });

    describe("getSteamCallbackToastDescriptor", () => {
        it("maps linked status to success descriptor", () => {
            const descriptor = getSteamCallbackToastDescriptor({
                status: "linked",
                steamId: "76561199309533416",
            });
            expect(descriptor.type).toBe("success");
            expect(descriptor.key).toMatch(/^steam\./);
        });

        it("maps all 7 known error reasons plus unknown fallback to distinct error keys", () => {
            const reasons: SteamCallbackErrorReason[] = [
                "missing_state",
                "invalid_state",
                "verification_failed",
                "already_linked",
                "user_already_linked",
                "link_disabled",
                "callback_failed",
            ];

            const linkedDescriptor = getSteamCallbackToastDescriptor({ status: "linked" });
            const keys = new Set<string>([linkedDescriptor.key]);

            for (const reason of reasons) {
                const desc = getSteamCallbackToastDescriptor({ status: "error", reason });
                expect(desc.type).toBe("error");
                expect(desc.key).toMatch(/^steam\./);
                keys.add(desc.key);
            }

            const unknownDesc = getSteamCallbackToastDescriptor({
                status: "error",
                reason: "unexpected_error",
            });
            expect(unknownDesc.type).toBe("error");
            expect(unknownDesc.key).toMatch(/^steam\./);
            keys.add(unknownDesc.key);

            expect(keys.size).toBe(9);
        });

        it("falls back to unknown error key for Object.prototype property names", () => {
            for (const protoKey of ["toString", "constructor", "valueOf", "__proto__"]) {
                expect(
                    getSteamCallbackToastDescriptor({ status: "error", reason: protoKey })
                ).toEqual({
                    type: "error",
                    key: "steam.callback.errors.unknown",
                });
            }
        });
    });

    describe("buildSteamInitRedirectPath", () => {
        it("builds allowlisted settings and profile paths", () => {
            expect(buildSteamInitRedirectPath("/profile/me", "games")).toBe("/profile/me?tab=games");
            expect(buildSteamInitRedirectPath("/profile/@johndoe", "games")).toBe(
                "/profile/@johndoe?tab=games"
            );
            expect(buildSteamInitRedirectPath("/profile/john_doe-1.2", "games")).toBe(
                "/profile/john_doe-1.2?tab=games"
            );
            expect(buildSteamInitRedirectPath("/settings", "account")).toBe("/settings?tab=account");
            expect(buildSteamInitRedirectPath("/settings")).toBe("/settings");
        });

        it("rejects untrusted routes, traversal, protocols, whitespace, backslashes, and percent encoding", () => {
            expect(buildSteamInitRedirectPath("/admin", "users")).toBeUndefined();
            expect(buildSteamInitRedirectPath("/profile/@", "games")).toBeUndefined();
            expect(buildSteamInitRedirectPath("//evil.com/settings", "account")).toBeUndefined();
            expect(buildSteamInitRedirectPath("https://evil.com/settings", "account")).toBeUndefined();
            expect(buildSteamInitRedirectPath("/profile/../admin", "games")).toBeUndefined();
            expect(buildSteamInitRedirectPath("/profile/me\\evil", "games")).toBeUndefined();
            expect(buildSteamInitRedirectPath("/settings%20", "account")).toBeUndefined();
            expect(buildSteamInitRedirectPath("/settings foo", "account")).toBeUndefined();
            expect(
                buildSteamInitRedirectPath("/settings", "account&next=https://evil.com")
            ).toBeUndefined();
            expect(buildSteamInitRedirectPath("", "account")).toBeUndefined();
        });
    });

    describe("isSafeSteamRedirectUrl", () => {
        it("accepts Steam OpenID HTTPS URLs and safe same-origin relative paths", () => {
            expect(
                isSafeSteamRedirectUrl(
                    "https://steamcommunity.com/openid/login?openid.ns=http%3A%2F%2Fspecs.openid.net%2Fauth%2F2.0"
                )
            ).toBe(true);
            expect(isSafeSteamRedirectUrl("/settings?tab=account")).toBe(true);
        });

        it("rejects external non-Steam URLs, credentialed URLs, protocol-relative URLs, javascript URLs, and malformed inputs", () => {
            expect(isSafeSteamRedirectUrl("http://evil.com")).toBe(false);
            expect(isSafeSteamRedirectUrl("https://evil.com/openid")).toBe(false);
            expect(isSafeSteamRedirectUrl("https://steamcommunity.com.evil.com/openid")).toBe(false);
            expect(isSafeSteamRedirectUrl("http://steamcommunity.com/openid/login")).toBe(false);
            expect(isSafeSteamRedirectUrl("https://user@steamcommunity.com/openid/login")).toBe(false);
            expect(isSafeSteamRedirectUrl("https://user:pass@steamcommunity.com/openid/login")).toBe(false);
            expect(isSafeSteamRedirectUrl("https://:pass@steamcommunity.com/openid/login")).toBe(false);
            expect(isSafeSteamRedirectUrl("//evil.com")).toBe(false);
            expect(isSafeSteamRedirectUrl("javascript:alert(1)")).toBe(false);
            expect(isSafeSteamRedirectUrl("")).toBe(false);
            expect(isSafeSteamRedirectUrl("https://steamcommunity.com/openid login")).toBe(false);
        });
    });

    describe("classifySteamLinkInitError", () => {
        it("classifies HTTP 503 as disabled", () => {
            expect(classifySteamLinkInitError({ status: 503, message: "Service unavailable" })).toBe("disabled");
        });

        it("classifies link_disabled codes/reasons and Steam-specific disabled messages as disabled", () => {
            expect(classifySteamLinkInitError({ status: 400, data: { code: "link_disabled" } })).toBe("disabled");
            expect(classifySteamLinkInitError({ status: 400, data: { reason: "link_disabled" } })).toBe("disabled");
            expect(classifySteamLinkInitError({ status: 400, message: "Steam link is disabled" })).toBe("disabled");
            expect(
                classifySteamLinkInitError({
                    status: 400,
                    data: { message: "Steam account linking is currently disabled" },
                })
            ).toBe("disabled");
        });

        it("does not misclassify unrelated disabled strings as link_disabled", () => {
            expect(classifySteamLinkInitError({ status: 403, message: "Account disabled" })).toBe("failed");
            expect(
                classifySteamLinkInitError({ status: 403, data: { message: "User profile disabled by admin" } })
            ).toBe("failed");
        });

        it("classifies HTTP 429 as rate_limited", () => {
            expect(classifySteamLinkInitError({ status: 429, message: "Too many requests" })).toBe("rate_limited");
        });

        it("falls back to failed for generic errors and non-object inputs", () => {
            expect(classifySteamLinkInitError(new Error("Network failure"))).toBe("failed");
            expect(classifySteamLinkInitError({ status: 500, message: "Internal error" })).toBe("failed");
            expect(classifySteamLinkInitError(null)).toBe("failed");
            expect(classifySteamLinkInitError("disabled")).toBe("failed");
        });
    });

    describe("formatSteamPlaytimeHours & getSteamGameArtworkUrl", () => {
        it("formats minutes to rounded 1-decimal hours string", () => {
            expect(formatSteamPlaytimeHours(150)).toBe("2.5");
            expect(formatSteamPlaytimeHours(60)).toBe("1");
            expect(formatSteamPlaytimeHours(0)).toBe("0");
            expect(formatSteamPlaytimeHours(-30)).toBe("0");
        });

        it("builds Steam artwork URL from full URL, icon hash, or header fallback", () => {
            expect(getSteamGameArtworkUrl(730, null)).toBe(
                "https://cdn.akamai.steamstatic.com/steam/apps/730/header.jpg"
            );
            expect(getSteamGameArtworkUrl(730, "")).toBe(
                "https://cdn.akamai.steamstatic.com/steam/apps/730/header.jpg"
            );
            expect(getSteamGameArtworkUrl(730, "abc123hash")).toBe(
                "https://shared.akamai.steamstatic.com/community_assets/images/apps/730/abc123hash.jpg"
            );
            expect(
                getSteamGameArtworkUrl(730, "https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg")
            ).toBe("https://cdn.cloudflare.steamstatic.com/steam/apps/730/header.jpg");
            expect(getSteamGameIconUrl(3513350, "wuwaicon")).toBe(
                "https://shared.akamai.steamstatic.com/community_assets/images/apps/3513350/wuwaicon.jpg"
            );
            expect(
                getSteamGameIconCandidates(
                    3513350,
                    "https://media.steampowered.com/steamcommunity/public/images/apps/3513350/wuwaicon.jpg"
                )
            ).toEqual([
                "https://shared.akamai.steamstatic.com/community_assets/images/apps/3513350/wuwaicon.jpg",
                "https://shared.fastly.steamstatic.com/community_assets/images/apps/3513350/wuwaicon.jpg",
                "https://media.steampowered.com/steamcommunity/public/images/apps/3513350/wuwaicon.jpg",
            ]);
        });

        it("orders resolved header, logoUrl, Steam CDN mirrors, and icon hash without duplicates", () => {
            const candidates = buildSteamArtworkCandidates({
                appid: 3513350,
                logoUrl: "https://cdn.akamai.steamstatic.com/steam/apps/3513350/header.jpg",
                iconUrl: "wuwaiconhash",
                resolvedHeaderUrl:
                    "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/hash123/header.jpg",
            });

            expect(candidates).toEqual([
                "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/hash123/header.jpg",
                "https://cdn.akamai.steamstatic.com/steam/apps/3513350/header.jpg",
                "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/3513350/header.jpg",
                "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/library_hero.jpg",
                "https://cdn.akamai.steamstatic.com/steam/apps/3513350/library_hero.jpg",
                "https://shared.akamai.steamstatic.com/community_assets/images/apps/3513350/wuwaiconhash.jpg",
                "https://shared.fastly.steamstatic.com/community_assets/images/apps/3513350/wuwaiconhash.jpg",
                "https://media.steampowered.com/steamcommunity/public/images/apps/3513350/wuwaiconhash.jpg",
            ]);
        });

        it("demotes 1:1 Steam community icon logoUrl behind header.jpg and library_hero.jpg CDN candidates", () => {
            const syncedIconUrl =
                "https://shared.akamai.steamstatic.com/community_assets/images/apps/3513350/wuwaiconhash.jpg";

            expect(isLowResSteamIconUrl(syncedIconUrl)).toBe(true);
            expect(
                isLowResSteamIconUrl(
                    "https://media.steampowered.com/steamcommunity/public/images/apps/3513350/wuwaiconhash.jpg"
                )
            ).toBe(true);
            expect(
                isLowResSteamIconUrl(
                    "https://cdn.cloudflare.steamstatic.com/steam/apps/730/capsule_sm_120.jpg"
                )
            ).toBe(true);
            expect(
                isLowResSteamIconUrl(
                    "https://cdn.akamai.steamstatic.com/steam/apps/730/header.jpg"
                )
            ).toBe(false);

            expect(
                buildSteamArtworkCandidates({
                    appid: 3513350,
                    logoUrl: syncedIconUrl,
                })
            ).toEqual([
                "https://cdn.akamai.steamstatic.com/steam/apps/3513350/header.jpg",
                "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/3513350/header.jpg",
                "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3513350/library_hero.jpg",
                "https://cdn.akamai.steamstatic.com/steam/apps/3513350/library_hero.jpg",
                syncedIconUrl,
                "https://shared.fastly.steamstatic.com/community_assets/images/apps/3513350/wuwaiconhash.jpg",
                "https://media.steampowered.com/steamcommunity/public/images/apps/3513350/wuwaiconhash.jpg",
            ]);
        });
    });

    describe("dismissed Steam banner storage helpers", () => {
        it("handles missing localStorage safely without throwing", () => {
            vi.stubGlobal("localStorage", undefined);
            expect(getDismissedSteamBannerKey("user-1")).toContain("user-1");
            expect(isSteamBannerDismissed("user-1")).toBe(false);
            expect(() => setSteamBannerDismissed("user-1", true)).not.toThrow();
        });

        it("persists and reads dismissal state per userId when localStorage exists", () => {
            const store = new Map<string, string>();
            vi.stubGlobal("localStorage", {
                getItem: (key: string) => store.get(key) ?? null,
                setItem: (key: string, value: string) => {
                    store.set(key, value);
                },
                removeItem: (key: string) => {
                    store.delete(key);
                },
            });

            expect(isSteamBannerDismissed("user-1")).toBe(false);
            setSteamBannerDismissed("user-1", true);
            expect(isSteamBannerDismissed("user-1")).toBe(true);
            expect(isSteamBannerDismissed("user-2")).toBe(false);

            setSteamBannerDismissed("user-1", false);
            expect(isSteamBannerDismissed("user-1")).toBe(false);
        });
    });
});
