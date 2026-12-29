import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const getMyProfileMock = vi.fn();

vi.mock("@/shared/api", () => ({
    authApi: {
        logout: vi.fn().mockResolvedValue(undefined),
    },
    profilesApi: {
        getMyProfile: (...args: unknown[]) => getMyProfileMock(...args),
    },
    usersApi: {},
}));

vi.mock("@/shared/api/client", () => ({
    performTokenRefresh: vi.fn().mockResolvedValue(null),
    isTokenExpired: vi.fn().mockReturnValue(false),
    getTokenExp: vi.fn().mockReturnValue(Math.floor(Date.now() / 1000) + 3600),
}));

function makeJwt(payload: Record<string, unknown>): string {
    const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const body = btoa(JSON.stringify(payload))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
    return `${header}.${body}.sig`;
}

function createMemoryStorage(): Storage {
    const map = new Map<string, string>();
    return {
        get length() {
            return map.size;
        },
        clear: () => map.clear(),
        getItem: (key: string) => map.get(key) ?? null,
        key: (index: number) => Array.from(map.keys())[index] ?? null,
        removeItem: (key: string) => {
            map.delete(key);
        },
        setItem: (key: string, value: string) => {
            map.set(key, value);
        },
    };
}

describe("useAuthStore.initializeAuth role hydration", () => {
    beforeEach(() => {
        vi.resetModules();
        getMyProfileMock.mockReset();

        const storage = createMemoryStorage();
        const eventTarget = new EventTarget();
        vi.stubGlobal("localStorage", storage);
        vi.stubGlobal("window", {
            addEventListener: eventTarget.addEventListener.bind(eventTarget),
            removeEventListener: eventTarget.removeEventListener.bind(eventTarget),
            dispatchEvent: eventTarget.dispatchEvent.bind(eventTarget),
        });
        vi.stubGlobal("document", {
            visibilityState: "visible",
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            querySelector: vi.fn().mockReturnValue(null),
            documentElement: {
                classList: { add: vi.fn(), remove: vi.fn() },
                setAttribute: vi.fn(),
                style: {},
            },
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("hydrates role from /profiles/me when present", async () => {
        const token = makeJwt({ sub: "u1", email: "alex@ludon.gg", role: "user" });
        localStorage.setItem("ludon_access_token", token);
        getMyProfileMock.mockResolvedValueOnce({
            id: "u1",
            username: "alex_chen",
            name: "Alex Chen",
            email: "alex@ludon.gg",
            role: "ADMIN",
            isVerified: true,
        });

        const { useAuthStore } = await import("./useAuthStore");
        await useAuthStore.getState().initializeAuth();

        expect(useAuthStore.getState().user?.role).toBe("admin");
    });

    it("falls back to JWT role when /profiles/me omits role", async () => {
        const token = makeJwt({ sub: "u1", email: "alex@ludon.gg", role: "admin" });
        localStorage.setItem("ludon_access_token", token);
        getMyProfileMock.mockResolvedValueOnce({
            id: "u1",
            username: "alex_chen",
            name: "Alex Chen",
            email: "alex@ludon.gg",
            isVerified: true,
        });

        const { useAuthStore } = await import("./useAuthStore");
        await useAuthStore.getState().initializeAuth();

        expect(useAuthStore.getState().user?.role).toBe("admin");
    });

    it("defaults to user when neither /profiles/me nor JWT provides a valid role", async () => {
        const token = makeJwt({ sub: "u1", email: "gamer@ludon.gg", role: "super_invalid" });
        localStorage.setItem("ludon_access_token", token);
        getMyProfileMock.mockResolvedValueOnce({
            id: "u1",
            username: "gamer",
            name: "Gamer",
            email: "gamer@ludon.gg",
            isVerified: true,
        });

        const { useAuthStore } = await import("./useAuthStore");
        await useAuthStore.getState().initializeAuth();

        expect(useAuthStore.getState().user?.role).toBe("user");
    });
});
