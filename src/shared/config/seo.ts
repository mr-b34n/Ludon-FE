export const SITE_URL = 'https://ludon.games';
export const SITE_NAME = 'Ludon';
export const DEFAULT_SEO_TITLE = 'Ludon - Gaming Social Network & Community';
export const DEFAULT_SEO_DESCRIPTION =
    'Ludon - The social network, strategy hub, and game discovery community built for gamers.';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;

/** Routes that must never be indexed by search engines. */
export const PRIVATE_ROUTE_PREFIXES = [
    '/settings',
    '/messages',
    '/admin',
    '/auth',
    '/reset-password',
    '/verify-email',
    '/squad',
] as const;

export function isPrivatePath(pathname: string): boolean {
    return PRIVATE_ROUTE_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
}

let noindexOverrideCount = 0;

/** Used by views like the 404 fallback to temporarily force noindex. */
export function setNoindexOverride(active: boolean): void {
    noindexOverrideCount = Math.max(0, noindexOverrideCount + (active ? 1 : -1));
}

export function isNoindexOverrideActive(): boolean {
    return noindexOverrideCount > 0;
}

export function toAbsoluteUrl(pathOrUrl: string): string {
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
    return `${SITE_URL}${path}`;
}

export function normalizeCanonicalPath(pathname: string): string {
    if (!pathname || pathname === '/') return '/';
    return pathname.replace(/\/+$/, '') || '/';
}
