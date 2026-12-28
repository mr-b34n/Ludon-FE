import { env } from "@/shared/config/env";

type SentryModule = typeof import("@sentry/react");
type SentryUserInput = { id: string; username?: string } | null;
type SanitizedSentryUser = { id: string; username?: string } | null;

let initialized = false;
let sentryModule: SentryModule | null = null;
let initPromise: Promise<void> | null = null;
let pendingUser: SanitizedSentryUser | undefined = undefined;

function buildTracePropagationTargets(): Array<string | RegExp> {
    const targets: Array<string | RegExp> = [/^\/api/, /^https:\/\/api\.ludon\.games/];
    const apiBase = env.VITE_API_BASE_URL.trim();
    if (apiBase.startsWith("http://") || apiBase.startsWith("https://")) {
        targets.push(apiBase);
    }
    return targets;
}

function sanitizeSentryUser(user: SentryUserInput): SanitizedSentryUser {
    if (!user) {
        return null;
    }
    return {
        id: user.id,
        ...(user.username ? { username: user.username } : {}),
    };
}

function isSentryConfigured(): boolean {
    return Boolean(env.VITE_SENTRY_DSN) && env.MODE !== "test";
}

export function initFrontendSentry(): Promise<void> {
    if (initialized || !isSentryConfigured()) {
        return Promise.resolve();
    }
    if (initPromise) {
        return initPromise;
    }

    initPromise = import("@sentry/react")
        .then((Sentry) => {
            Sentry.init({
                dsn: env.VITE_SENTRY_DSN,
                environment: env.VITE_SENTRY_ENVIRONMENT,
                release: env.VITE_SENTRY_RELEASE,
                integrations: [Sentry.browserTracingIntegration()],
                tracePropagationTargets: buildTracePropagationTargets(),
                tracesSampleRate: env.VITE_SENTRY_TRACES_SAMPLE_RATE,
                dataCollection: {
                    userInfo: false,
                    cookies: false,
                    httpBodies: [],
                },
            });

            sentryModule = Sentry;
            initialized = true;

            if (pendingUser !== undefined) {
                Sentry.setUser(pendingUser);
                pendingUser = undefined;
            }
        })
        .catch(() => {
            initPromise = null;
        });

    return initPromise;
}

export function isFrontendSentryEnabled(): boolean {
    return initialized;
}

export function captureFrontendException(
    error: unknown,
    context?: Record<string, unknown>,
): void {
    if (initialized && sentryModule) {
        sentryModule.captureException(error, context ? { extra: context } : undefined);
        return;
    }
    if (initPromise) {
        void initPromise.then(() => {
            if (initialized && sentryModule) {
                sentryModule.captureException(error, context ? { extra: context } : undefined);
            }
        });
    }
}

export function syncSentryUser(user: SentryUserInput): void {
    const sanitized = sanitizeSentryUser(user);
    if (initialized && sentryModule) {
        sentryModule.setUser(sanitized);
        return;
    }
    if (initPromise || isSentryConfigured()) {
        pendingUser = sanitized;
    }
}
