export const GOOGLE_OAUTH_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_OAUTH_MESSAGE_TYPE = "ludon-google-oauth";
const OAUTH_POPUP_TIMEOUT_MS = 5 * 60 * 1000;

export type GoogleIdentityErrorCode =
    | "unavailable"
    | "prompt_unavailable"
    | "prompt_dismissed"
    | "missing_credential";

export class GoogleIdentityError extends Error {
    readonly code: GoogleIdentityErrorCode;
    readonly reason?: string;

    constructor(code: GoogleIdentityErrorCode, message: string, reason?: string) {
        super(message);
        this.name = "GoogleIdentityError";
        this.code = code;
        this.reason = reason;
    }
}

export interface GoogleOAuthHashResult {
    state?: string;
    idToken?: string;
    error?: string;
}

interface GoogleOAuthRelayMessage {
    type: typeof GOOGLE_OAUTH_MESSAGE_TYPE;
    state?: string;
    idToken?: string;
    error?: string;
}

/** Reads and trims the configured Google Identity Services client ID. */
export function getGoogleClientId(
    rawClientId: unknown = import.meta.env.VITE_GOOGLE_CLIENT_ID
): string | null {
    if (typeof rawClientId !== "string") return null;
    const trimmed = rawClientId.trim();
    return trimmed || null;
}

function createRandomToken(): string {
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

function extractJwtNonce(token: string): string | null {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    try {
        const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = b64.padEnd(Math.ceil(b64.length / 4) * 4, "=");
        const payload = JSON.parse(atob(padded)) as { nonce?: unknown };
        return typeof payload.nonce === "string" ? payload.nonce : null;
    } catch {
        return null;
    }
}

/** Builds the Google OIDC popup URL returning an ID token to `<origin>/auth`. */
export function buildGoogleOAuthPopupUrl(params: {
    clientId: string;
    origin: string;
    state: string;
    nonce: string;
}): string {
    const url = new URL(GOOGLE_OAUTH_AUTH_ENDPOINT);
    url.searchParams.set("client_id", params.clientId);
    url.searchParams.set("redirect_uri", new URL("/auth", params.origin).toString());
    url.searchParams.set("response_type", "id_token");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", params.state);
    url.searchParams.set("nonce", params.nonce);
    url.searchParams.set("prompt", "select_account");
    return url.toString();
}

/** Extracts Google OAuth callback fields from the URL hash fragment. */
export function parseGoogleOAuthHash(hash: string): GoogleOAuthHashResult | null {
    const raw = hash.startsWith("#") ? hash.slice(1) : hash;
    if (!raw) return null;
    const params = new URLSearchParams(raw);
    const idToken = params.get("id_token")?.trim() || undefined;
    const error = params.get("error")?.trim() || undefined;
    const state = params.get("state")?.trim() || undefined;
    if (!idToken && !error) return null;
    return { state, idToken, error };
}

/** Relays a Google OAuth popup hash callback back to the opener window and closes the popup. */
export function relayGoogleOAuthPopupResult(): boolean {
    if (typeof window === "undefined") return false;
    const opener = window.opener as Window | null | undefined;
    if (!opener || opener === window) return false;

    const parsed = parseGoogleOAuthHash(window.location.hash || "");
    if (!parsed) return false;

    const message: GoogleOAuthRelayMessage = {
        type: GOOGLE_OAUTH_MESSAGE_TYPE,
        ...parsed,
    };
    opener.postMessage(message, window.location.origin);

    try {
        window.history.replaceState(
            null,
            "",
            `${window.location.pathname}${window.location.search}`
        );
    } catch {
        // Ignore history errors in restricted contexts
    }

    try {
        window.close();
    } catch {
        // Ignore close errors if browser restricts script close
    }
    return true;
}

/** Opens Google's OAuth popup from a user click and resolves with a verified-nonce ID token. */
export function requestGoogleCredential(clientId: string): Promise<string> {
    if (typeof window === "undefined") {
        return Promise.reject(
            new GoogleIdentityError("unavailable", "Google Sign-In is only available in a browser")
        );
    }

    const trimmedClientId = clientId.trim();
    if (!trimmedClientId) {
        return Promise.reject(
            new GoogleIdentityError("unavailable", "Google client ID is not configured")
        );
    }

    const state = createRandomToken();
    const nonce = createRandomToken();
    const authUrl = buildGoogleOAuthPopupUrl({
        clientId: trimmedClientId,
        origin: window.location.origin,
        state,
        nonce,
    });

    const width = 500;
    const height = 620;
    const left = Math.round((window.screenX ?? 0) + ((window.outerWidth ?? 1280) - width) / 2);
    const top = Math.round((window.screenY ?? 0) + ((window.outerHeight ?? 800) - height) / 2);
    const features = `popup=yes,width=${width},height=${height},left=${left},top=${top}`;

    const popup = window.open(authUrl, "ludon_google_oauth", features);
    if (!popup || popup.closed) {
        return Promise.reject(
            new GoogleIdentityError(
                "prompt_unavailable",
                "Google Sign-In popup was blocked by the browser",
                "popup_blocked"
            )
        );
    }

    return new Promise<string>((resolve, reject) => {
        let settled = false;
        let closeGraceTimer: ReturnType<typeof setTimeout> | null = null;

        const cleanup = () => {
            window.removeEventListener("message", handleMessage);
            clearInterval(pollClosedTimer);
            clearTimeout(timeoutTimer);
            if (closeGraceTimer) clearTimeout(closeGraceTimer);
            try {
                if (!popup.closed) popup.close();
            } catch {
                // Ignore cross-origin close errors
            }
        };

        const finishResolve = (token: string) => {
            if (settled) return;
            settled = true;
            cleanup();
            resolve(token);
        };

        const finishReject = (err: GoogleIdentityError) => {
            if (settled) return;
            settled = true;
            cleanup();
            reject(err);
        };

        const handleMessage = (event: MessageEvent) => {
            if (event.origin !== window.location.origin) return;
            const data = event.data as Partial<GoogleOAuthRelayMessage> | null;
            if (!data || data.type !== GOOGLE_OAUTH_MESSAGE_TYPE || data.state !== state) {
                return;
            }

            if (data.error) {
                finishReject(
                    new GoogleIdentityError(
                        "prompt_dismissed",
                        "Google Sign-In was cancelled",
                        data.error
                    )
                );
                return;
            }

            const token = data.idToken?.trim();
            if (!token || extractJwtNonce(token) !== nonce) {
                finishReject(
                    new GoogleIdentityError(
                        "missing_credential",
                        "Google did not return a valid credential"
                    )
                );
                return;
            }

            finishResolve(token);
        };

        const pollClosedTimer = setInterval(() => {
            if (!popup.closed || closeGraceTimer) return;
            closeGraceTimer = setTimeout(() => {
                finishReject(
                    new GoogleIdentityError(
                        "prompt_dismissed",
                        "Google Sign-In was cancelled",
                        "popup_closed"
                    )
                );
            }, 300);
        }, 300);

        const timeoutTimer = setTimeout(() => {
            finishReject(
                new GoogleIdentityError(
                    "prompt_dismissed",
                    "Google Sign-In timed out",
                    "popup_timeout"
                )
            );
        }, OAUTH_POPUP_TIMEOUT_MS);

        window.addEventListener("message", handleMessage);
    });
}
