import { env } from "./env";

const DEFAULT_ADMIN_HOSTS = ["admin.ludon.games", "admin.localhost"];
const MAIN_PRODUCTION_HOSTS = new Set(["ludon.games", "www.ludon.games"]);

function normalizeHostname(raw?: string): string {
    if (!raw) return "";
    return raw.trim().split(":")[0].toLowerCase();
}

function getExtraAdminHosts(): string[] {
    if (!env.VITE_ADMIN_HOSTS) return [];
    return env.VITE_ADMIN_HOSTS.split(",")
        .map((host) => normalizeHostname(host))
        .filter(Boolean);
}

export function isAdminSubdomain(hostname?: string): boolean {
    const resolved =
        hostname !== undefined
            ? normalizeHostname(hostname)
            : typeof window !== "undefined"
            ? normalizeHostname(window.location.hostname)
            : "";

    if (!resolved) return false;
    const allowed = new Set([...DEFAULT_ADMIN_HOSTS, ...getExtraAdminHosts()]);
    return allowed.has(resolved);
}

export function isMainProductionHost(hostname?: string): boolean {
    const resolved =
        hostname !== undefined
            ? normalizeHostname(hostname)
            : typeof window !== "undefined"
            ? normalizeHostname(window.location.hostname)
            : "";

    return MAIN_PRODUCTION_HOSTS.has(resolved);
}

export function getMainAppUrl(loc?: {
    hostname?: string;
    protocol?: string;
    port?: string;
}): string {
    if (env.VITE_MAIN_APP_URL) {
        return env.VITE_MAIN_APP_URL.replace(/\/+$/, "");
    }

    const activeLoc =
        loc ?? (typeof window !== "undefined" ? window.location : undefined);
    const hostname = normalizeHostname(activeLoc?.hostname);

    if (hostname === "admin.localhost") {
        const protocol = activeLoc?.protocol || "http:";
        const portSuffix = activeLoc?.port ? `:${activeLoc.port}` : "";
        return `${protocol}//localhost${portSuffix}`;
    }

    return "https://ludon.games";
}

export function getAdminAppUrl(tab?: string): string {
    const base = (env.VITE_ADMIN_APP_URL || "https://admin.ludon.games").replace(
        /\/+$/,
        ""
    );
    const trimmedTab = tab?.trim();
    if (!trimmedTab) return `${base}/`;
    return `${base}/?tab=${encodeURIComponent(trimmedTab)}`;
}

export function getAdminTabRoutePath(hostname?: string): "/" | "/admin" {
    return isAdminSubdomain(hostname) ? "/" : "/admin";
}
