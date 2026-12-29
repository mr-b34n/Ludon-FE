import { afterEach, describe, expect, it, vi } from "vitest";

const sentryMock = {
    init: vi.fn(),
    browserTracingIntegration: vi.fn(() => ({ name: "BrowserTracing" })),
    captureException: vi.fn(),
    setUser: vi.fn(),
};

vi.mock("@sentry/react", () => sentryMock);

describe("frontend sentry helper", () => {
    afterEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
    });

    it("is a no-op when VITE_SENTRY_DSN is unset", async () => {
        vi.doMock("@/shared/config/env", () => ({
            env: {
                MODE: "production",
                DEV: false,
                PROD: true,
                VITE_API_BASE_URL: "https://api.ludon.games",
                VITE_ENABLE_MOCK_FALLBACK: false,
                VITE_SENTRY_DSN: undefined,
                VITE_SENTRY_ENVIRONMENT: "production",
                VITE_SENTRY_TRACES_SAMPLE_RATE: 0.1,
                VITE_ENABLE_VERCEL_OBSERVABILITY: true,
            },
        }));

        const sentryHelper = await import("./sentry");
        await sentryHelper.initFrontendSentry();
        sentryHelper.captureFrontendException(new Error("boom"));
        sentryHelper.syncSentryUser({ id: "u-1", username: "player1" });

        expect(sentryHelper.isFrontendSentryEnabled()).toBe(false);
        expect(sentryMock.init).not.toHaveBeenCalled();
        expect(sentryMock.captureException).not.toHaveBeenCalled();
        expect(sentryMock.setUser).not.toHaveBeenCalled();
    });

    it("initializes Sentry and strips non-allowlisted user fields when DSN is set", async () => {
        vi.doMock("@/shared/config/env", () => ({
            env: {
                MODE: "production",
                DEV: false,
                PROD: true,
                VITE_API_BASE_URL: "https://api.ludon.games",
                VITE_ENABLE_MOCK_FALLBACK: false,
                VITE_SENTRY_DSN: "https://examplePublicKey@o0.ingest.sentry.io/0",
                VITE_SENTRY_ENVIRONMENT: "production",
                VITE_SENTRY_RELEASE: "sha-123",
                VITE_SENTRY_TRACES_SAMPLE_RATE: 0.2,
                VITE_ENABLE_VERCEL_OBSERVABILITY: true,
            },
        }));

        const sentryHelper = await import("./sentry");
        await sentryHelper.initFrontendSentry();

        expect(sentryHelper.isFrontendSentryEnabled()).toBe(true);
        expect(sentryMock.init).toHaveBeenCalledWith(
            expect.objectContaining({
                dsn: "https://examplePublicKey@o0.ingest.sentry.io/0",
                environment: "production",
                release: "sha-123",
                tracesSampleRate: 0.2,
                dataCollection: {
                    userInfo: false,
                    cookies: false,
                    httpBodies: [],
                },
            }),
        );

        sentryHelper.syncSentryUser({
            id: "u-42",
            username: "gamer42",
            email: "secret@example.com",
        } as { id: string; username?: string });

        expect(sentryMock.setUser).toHaveBeenCalledWith({
            id: "u-42",
            username: "gamer42",
        });

        sentryHelper.syncSentryUser(null);
        expect(sentryMock.setUser).toHaveBeenCalledWith(null);
    });

    it("applies user synced before initFrontendSentry resolves", async () => {
        vi.doMock("@/shared/config/env", () => ({
            env: {
                MODE: "production",
                DEV: false,
                PROD: true,
                VITE_API_BASE_URL: "https://api.ludon.games",
                VITE_ENABLE_MOCK_FALLBACK: false,
                VITE_SENTRY_DSN: "https://examplePublicKey@o0.ingest.sentry.io/0",
                VITE_SENTRY_ENVIRONMENT: "production",
                VITE_SENTRY_TRACES_SAMPLE_RATE: 0.1,
                VITE_ENABLE_VERCEL_OBSERVABILITY: true,
            },
        }));

        const sentryHelper = await import("./sentry");
        const initTask = sentryHelper.initFrontendSentry();
        sentryHelper.syncSentryUser({
            id: "u-99",
            username: "earlybird",
            email: "hidden@example.com",
        } as { id: string; username?: string });

        expect(sentryMock.setUser).not.toHaveBeenCalled();

        await initTask;

        expect(sentryMock.setUser).toHaveBeenCalledWith({
            id: "u-99",
            username: "earlybird",
        });
    });
});
