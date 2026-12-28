import * as Sentry from "@sentry/react";
import { env } from "@/shared/config/env";

let initialized = false;

function buildTracePropagationTargets(): Array<string | RegExp> {
    const targets: Array<string | RegExp> = [/^\/api/, /^https:\/\/api\.ludon\.games/];
    const apiBase = env.VITE_API_BASE_URL.trim();
    if (apiBase.startsWith("http://") || apiBase.startsWith("https://")) {
        targets.push(apiBase);
    }
    return targets;
}

export function initFrontendSentry(): void {
    if (initialized || !env.VITE_SENTRY_DSN || env.MODE === "test") {
        return;
    }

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

    initialized = true;
}

export function isFrontendSentryEnabled(): boolean {
    return initialized;
}

export function captureFrontendException(
    error: unknown,
    context?: Record<string, unknown>,
): void {
    if (!initialized) {
        return;
    }
    Sentry.captureException(error, context ? { extra: context } : undefined);
}

export function syncSentryUser(
    user: { id: string; username?: string } | null,
): void {
    if (!initialized) {
        return;
    }
    if (!user) {
        Sentry.setUser(null);
        return;
    }
    Sentry.setUser({
        id: user.id,
        ...(user.username ? { username: user.username } : {}),
    });
}
