/**
 * Type-safe Environment Validation for Ludon
 * Zero-dependency validation enforcing configuration contracts across Dev, Preview, and Production.
 */
export interface AppEnv {
    MODE: string;
    DEV: boolean;
    PROD: boolean;
    VITE_API_BASE_URL: string;
    VITE_R2_PUBLIC_URL?: string;
    VITE_ENABLE_MOCK_FALLBACK: boolean;
    VITE_SENTRY_DSN?: string;
    VITE_SENTRY_ENVIRONMENT: string;
    VITE_SENTRY_RELEASE?: string;
    VITE_SENTRY_TRACES_SAMPLE_RATE: number;
    VITE_ENABLE_VERCEL_OBSERVABILITY: boolean;
    VITE_ADMIN_HOSTS?: string;
    VITE_ADMIN_APP_URL?: string;
    VITE_MAIN_APP_URL?: string;
}

function parseBool(val: unknown, fallback: boolean): boolean {
    if (val === undefined || val === null || val === "") return fallback;
    if (typeof val === "boolean") return val;
    const str = String(val).trim().toLowerCase();
    return str === "true" || str === "1";
}

function parseOptionalUrl(val: unknown): string | undefined {
    if (typeof val !== "string" || !val.trim()) return undefined;
    try {
        new URL(val);
        return val;
    } catch {
        return undefined;
    }
}

function parseOptionalString(val: unknown): string | undefined {
    if (typeof val !== "string") return undefined;
    const trimmed = val.trim();
    return trimmed ? trimmed : undefined;
}

function parseSampleRate(val: unknown, fallback: number): number {
    if (val === undefined || val === null || val === "") return fallback;
    const parsed = Number(val);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(1, Math.max(0, parsed));
}

const mode = typeof import.meta.env.MODE === "string" ? import.meta.env.MODE : "development";
const isProd = Boolean(import.meta.env.PROD ?? false);

export const env: AppEnv = {
    MODE: mode,
    DEV: Boolean(import.meta.env.DEV ?? true),
    PROD: isProd,
    VITE_API_BASE_URL:
        typeof import.meta.env.VITE_API_BASE_URL === "string"
            ? import.meta.env.VITE_API_BASE_URL
            : "",
    VITE_R2_PUBLIC_URL: parseOptionalUrl(import.meta.env.VITE_R2_PUBLIC_URL),
    VITE_ENABLE_MOCK_FALLBACK: parseBool(import.meta.env.VITE_ENABLE_MOCK_FALLBACK, true),
    VITE_SENTRY_DSN: parseOptionalUrl(import.meta.env.VITE_SENTRY_DSN),
    VITE_SENTRY_ENVIRONMENT: parseOptionalString(import.meta.env.VITE_SENTRY_ENVIRONMENT) ?? mode,
    VITE_SENTRY_RELEASE: parseOptionalString(import.meta.env.VITE_SENTRY_RELEASE),
    VITE_SENTRY_TRACES_SAMPLE_RATE: parseSampleRate(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE, 0.1),
    VITE_ENABLE_VERCEL_OBSERVABILITY: parseBool(import.meta.env.VITE_ENABLE_VERCEL_OBSERVABILITY, isProd),
    VITE_ADMIN_HOSTS: parseOptionalString(import.meta.env.VITE_ADMIN_HOSTS),
    VITE_ADMIN_APP_URL: parseOptionalUrl(import.meta.env.VITE_ADMIN_APP_URL),
    VITE_MAIN_APP_URL: parseOptionalUrl(import.meta.env.VITE_MAIN_APP_URL),
};
