import { useEffect } from 'react';
import {
    DEFAULT_OG_IMAGE,
    DEFAULT_SEO_DESCRIPTION,
    DEFAULT_SEO_TITLE,
    SITE_NAME,
    isNoindexOverrideActive,
    setNoindexOverride,
    toAbsoluteUrl,
} from '@/shared/config/seo';

export interface SeoOptions {
    title?: string | null;
    description?: string | null;
    image?: string | null;
    type?: 'website' | 'article' | 'profile';
    noindex?: boolean;
    jsonLd?: Record<string, unknown> | Record<string, unknown>[] | null;
}

const MANAGED_ATTR = 'data-seo-managed';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
    if (typeof document === 'undefined') return;
    let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
    if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        el.setAttribute(MANAGED_ATTR, 'true');
        document.head.appendChild(el);
    }
    el.setAttribute('content', content);
}

function removeManagedJsonLd(): void {
    if (typeof document === 'undefined') return;
    document.head
        .querySelectorAll('script[type="application/ld+json"][data-seo-jsonld="true"]')
        .forEach((el) => el.remove());
}

/**
 * Per-view SEO metadata. Syncs description, social cards and optional JSON-LD.
 * Title, canonical, og:url and robots are kept in sync centrally by useSyncDocumentTitle.
 */
export function useSeo(options: SeoOptions = {}): void {
    const {
        description,
        image,
        type = 'website',
        noindex = false,
        jsonLd = null,
    } = options;

    useEffect(() => {
        const desc = (description || '').trim() || DEFAULT_SEO_DESCRIPTION;
        const img = toAbsoluteUrl((image || '').trim() || DEFAULT_OG_IMAGE);

        upsertMeta('name', 'description', desc);
        upsertMeta('property', 'og:description', desc);
        upsertMeta('name', 'twitter:description', desc);
        upsertMeta('property', 'og:image', img);
        upsertMeta('name', 'twitter:image', img);
        upsertMeta('property', 'og:type', type);
        upsertMeta('name', 'twitter:card', 'summary_large_image');

        if (noindex) setNoindexOverride(true);

        removeManagedJsonLd();
        if (jsonLd) {
            const blocks = Array.isArray(jsonLd) ? jsonLd : [jsonLd];
            blocks.forEach((block) => {
                const script = document.createElement('script');
                script.type = 'application/ld+json';
                script.setAttribute('data-seo-jsonld', 'true');
                script.textContent = JSON.stringify({
                    '@context': 'https://schema.org',
                    ...block,
                });
                document.head.appendChild(script);
            });
        }

        return () => {
            if (noindex) {
                setNoindexOverride(false);
                if (!isNoindexOverrideActive() && typeof document !== 'undefined') {
                    const robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
                    if (robots) robots.setAttribute('content', 'index, follow');
                }
            }
            removeManagedJsonLd();
            upsertMeta('name', 'description', DEFAULT_SEO_DESCRIPTION);
            upsertMeta('property', 'og:description', DEFAULT_SEO_DESCRIPTION);
            upsertMeta('name', 'twitter:description', DEFAULT_SEO_DESCRIPTION);
            upsertMeta('property', 'og:image', DEFAULT_OG_IMAGE);
            upsertMeta('name', 'twitter:image', DEFAULT_OG_IMAGE);
            upsertMeta('property', 'og:type', 'website');
        };
    }, [description, image, type, noindex, jsonLd]);
}

export { DEFAULT_SEO_TITLE, SITE_NAME };
