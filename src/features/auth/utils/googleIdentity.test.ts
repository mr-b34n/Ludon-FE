import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    GOOGLE_OAUTH_AUTH_ENDPOINT,
    GoogleIdentityError,
    buildGoogleOAuthPopupUrl,
    getGoogleClientId,
    parseGoogleOAuthHash,
    relayGoogleOAuthPopupResult,
    requestGoogleCredential,
} from "./googleIdentity";

function toBase64Url(str: string): string {
    return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function makeJwtWithNonce(nonce: string): string {
    const header = toBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const payload = toBase64Url(JSON.stringify({ sub: "123", nonce }));
    return `${header}.${payload}.sig`;
}

describe("googleIdentity", () => {
    let messageListeners: Array<(event: MessageEvent) => void>;
    let fakeWindow: Record<string, unknown>;

    beforeEach(() => {
        vi.useFakeTimers();
        messageListeners = [];
        fakeWindow = {
            location: {
                origin: "http://localhost:3000",
                pathname: "/auth",
                search: "",
                hash: "",
            },
            screenX: 0,
            screenY: 0,
            outerWidth: 1280,
            outerHeight: 800,
            history: {
                replaceState: vi.fn(),
            },
            close: vi.fn(),
            open: vi.fn(),
            addEventListener: vi.fn((type: string, cb: (event: MessageEvent) => void) => {
                if (type === "message") messageListeners.push(cb);
            }),
            removeEventListener: vi.fn((type: string, cb: (event: MessageEvent) => void) => {
                if (type === "message") {
                    messageListeners = messageListeners.filter((fn) => fn !== cb);
                }
            }),
        };
        vi.stubGlobal("window", fakeWindow);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe("getGoogleClientId", () => {
        it("returns trimmed client id when configured and null when empty", () => {
            expect(getGoogleClientId("  abc-123.apps.googleusercontent.com  ")).toBe(
                "abc-123.apps.googleusercontent.com"
            );
            expect(getGoogleClientId("")).toBeNull();
            expect(getGoogleClientId("   ")).toBeNull();
            expect(getGoogleClientId(undefined)).toBeNull();
        });
    });

    describe("buildGoogleOAuthPopupUrl", () => {
        it("builds OIDC id_token popup URL with /auth redirect_uri", () => {
            const url = new URL(
                buildGoogleOAuthPopupUrl({
                    clientId: "client-123",
                    origin: "http://localhost:3000",
                    state: "state-1",
                    nonce: "nonce-1",
                })
            );

            expect(`${url.origin}${url.pathname}`).toBe(GOOGLE_OAUTH_AUTH_ENDPOINT);
            expect(url.searchParams.get("client_id")).toBe("client-123");
            expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:3000/auth");
            expect(url.searchParams.get("response_type")).toBe("id_token");
            expect(url.searchParams.get("scope")).toBe("openid email profile");
            expect(url.searchParams.get("state")).toBe("state-1");
            expect(url.searchParams.get("nonce")).toBe("nonce-1");
            expect(url.searchParams.get("prompt")).toBe("select_account");
        });
    });

    describe("parseGoogleOAuthHash", () => {
        it("parses id_token, state, and error from hash fragment", () => {
            expect(parseGoogleOAuthHash("#state=s1&id_token=tok1")).toEqual({
                state: "s1",
                idToken: "tok1",
                error: undefined,
            });
            expect(parseGoogleOAuthHash("#error=access_denied&state=s2")).toEqual({
                state: "s2",
                idToken: undefined,
                error: "access_denied",
            });
            expect(parseGoogleOAuthHash("")).toBeNull();
            expect(parseGoogleOAuthHash("#unrelated=1")).toBeNull();
        });
    });

    describe("relayGoogleOAuthPopupResult", () => {
        it("posts result to same-origin opener, clears hash, and closes popup", () => {
            const openerPostMessage = vi.fn();
            fakeWindow.opener = { postMessage: openerPostMessage };
            (fakeWindow.location as { hash: string }).hash = "#state=s1&id_token=tok1";

            const relayed = relayGoogleOAuthPopupResult();

            expect(relayed).toBe(true);
            expect(openerPostMessage).toHaveBeenCalledWith(
                {
                    type: "ludon-google-oauth",
                    state: "s1",
                    idToken: "tok1",
                    error: undefined,
                },
                "http://localhost:3000"
            );
            expect((fakeWindow.history as { replaceState: ReturnType<typeof vi.fn> }).replaceState).toHaveBeenCalled();
            expect(fakeWindow.close).toHaveBeenCalled();
        });

        it("returns false when there is no opener or no oauth hash", () => {
            (fakeWindow.location as { hash: string }).hash = "#state=s1&id_token=tok1";
            expect(relayGoogleOAuthPopupResult()).toBe(false);

            fakeWindow.opener = { postMessage: vi.fn() };
            (fakeWindow.location as { hash: string }).hash = "";
            expect(relayGoogleOAuthPopupResult()).toBe(false);
        });
    });

    describe("requestGoogleCredential", () => {
        it("opens popup and resolves when matching same-origin message with valid nonce arrives", async () => {
            const popup = { closed: false, close: vi.fn() };
            let openedUrl = "";
            fakeWindow.open = vi.fn((url: string) => {
                openedUrl = url;
                return popup;
            });

            const promise = requestGoogleCredential("client-id-1");
            expect(fakeWindow.open).toHaveBeenCalledTimes(1);

            const parsedUrl = new URL(openedUrl);
            const state = parsedUrl.searchParams.get("state")!;
            const nonce = parsedUrl.searchParams.get("nonce")!;
            const validJwt = makeJwtWithNonce(nonce);

            // Ignore cross-origin or mismatched state messages
            for (const listener of messageListeners) {
                listener({
                    origin: "https://evil.example",
                    data: { type: "ludon-google-oauth", state, idToken: validJwt },
                } as MessageEvent);
                listener({
                    origin: "http://localhost:3000",
                    data: { type: "ludon-google-oauth", state: "wrong-state", idToken: validJwt },
                } as MessageEvent);
            }

            // Deliver valid message
            for (const listener of [...messageListeners]) {
                listener({
                    origin: "http://localhost:3000",
                    data: { type: "ludon-google-oauth", state, idToken: validJwt },
                } as MessageEvent);
            }

            await expect(promise).resolves.toBe(validJwt);
            expect(popup.close).toHaveBeenCalled();
        });

        it("rejects with prompt_unavailable when browser blocks window.open", async () => {
            fakeWindow.open = vi.fn(() => null);

            await expect(requestGoogleCredential("client-id-1")).rejects.toMatchObject({
                code: "prompt_unavailable",
            });
        });

        it("rejects with prompt_dismissed when user closes popup without completing login", async () => {
            const popup = { closed: false, close: vi.fn() };
            fakeWindow.open = vi.fn(() => popup);

            const promise = requestGoogleCredential("client-id-1");
            const assertion = expect(promise).rejects.toMatchObject({
                code: "prompt_dismissed",
            });
            popup.closed = true;
            await vi.advanceTimersByTimeAsync(1000);

            await assertion;
        });

        it("rejects with prompt_dismissed when Google returns access_denied", async () => {
            const popup = { closed: false, close: vi.fn() };
            let openedUrl = "";
            fakeWindow.open = vi.fn((url: string) => {
                openedUrl = url;
                return popup;
            });

            const promise = requestGoogleCredential("client-id-1");
            const state = new URL(openedUrl).searchParams.get("state")!;

            for (const listener of [...messageListeners]) {
                listener({
                    origin: "http://localhost:3000",
                    data: { type: "ludon-google-oauth", state, error: "access_denied" },
                } as MessageEvent);
            }

            await expect(promise).rejects.toBeInstanceOf(GoogleIdentityError);
            await expect(promise).rejects.toMatchObject({ code: "prompt_dismissed" });
        });
    });
});
