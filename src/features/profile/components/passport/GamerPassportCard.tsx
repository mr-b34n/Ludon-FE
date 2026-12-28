import { useState } from "react";
import { ArrowClockwise, LockSimple } from "@phosphor-icons/react";
import type { ProfilePassportDto } from "@/shared/api/types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import { Spinner } from "@/shared/components/ui";
import { SteamBrandIcon } from "@/shared/components/ui/BrandIcons";
import { RecentlyPlayedStrip } from "./RecentlyPlayedStrip";
import {
    buildSteamPassportViewModel,
    isSafeHttpUrl,
    type GamingProvider,
    type LinkedProviderAccount,
} from "./passportProviders";

export interface GamerPassportCardProps {
    passport?: ProfilePassportDto | null;
    isLoading?: boolean;
    isError?: boolean;
    isOwnProfile: boolean;
    isLinking?: boolean;
    isRefreshing?: boolean;
    /** Renders borderless inside a shared editorial sheet without an outer card surface. */
    embedded?: boolean;
    onLinkSteam?: () => void;
    onRefreshSteam?: () => void;
    t: TranslateFn;
}

function ProviderIcon({
    provider,
    className = "size-3.5 shrink-0 text-text-faint",
}: {
    provider: GamingProvider;
    className?: string;
}) {
    if (provider === "steam") {
        return <SteamBrandIcon className={className} />;
    }
    return null;
}

function AccountAvatar({ account }: { account: LinkedProviderAccount }) {
    const [failed, setFailed] = useState(false);

    if (!isSafeHttpUrl(account.avatarUrl) || failed) {
        return (
            <div className="size-6 rounded-md bg-surface-inner flex items-center justify-center shrink-0">
                <ProviderIcon provider={account.provider} />
            </div>
        );
    }

    return (
        <div className="relative size-6 shrink-0">
            <img
                src={account.avatarUrl}
                alt={account.handle}
                loading="lazy"
                onError={() => setFailed(true)}
                className="size-6 rounded-md object-cover bg-surface-inner"
            />
            {account.provider === "steam" && (
                <span
                    aria-hidden="true"
                    className="absolute -bottom-1 -right-1 size-3.5 rounded-full bg-surface border border-border-subtle flex items-center justify-center"
                >
                    <ProviderIcon
                        provider={account.provider}
                        className="size-2.5 text-text-muted"
                    />
                </span>
            )}
        </div>
    );
}

/**
 * Minimal, multi-provider-ready Gamer Passport header and active highlight strip.
 */
export function GamerPassportCard({
    passport,
    isLoading = false,
    isError = false,
    isOwnProfile,
    isLinking = false,
    isRefreshing = false,
    embedded = false,
    onLinkSteam,
    onRefreshSteam,
    t,
}: GamerPassportCardProps) {
    const outerClass = embedded
        ? "flex flex-col gap-4"
        : "bg-surface rounded-xl p-5 sm:p-6 flex flex-col gap-4";

    if (isLoading) {
        return (
            <section
                aria-busy="true"
                aria-label={t("common.loading", { defaultValue: "Loading..." })}
                className={`${outerClass} animate-pulse`}
            >
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="h-9 w-32 rounded-lg bg-surface-inner" />
                    <div className="flex items-center gap-3">
                        <div className="h-4 w-20 rounded bg-surface-inner" />
                        <div className="h-4 w-16 rounded bg-surface-inner" />
                    </div>
                </div>
                <div className="flex flex-col gap-2">
                    <div className="h-3.5 w-24 rounded bg-surface-inner" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        <div className="h-12 rounded-lg bg-surface-inner" />
                        <div className="h-12 rounded-lg bg-surface-inner" />
                    </div>
                </div>
            </section>
        );
    }

    if (isError && !passport) {
        if (!isOwnProfile) return null;

        return (
            <section className={outerClass}>
                <h2 className="text-lg font-bold tracking-tight text-text leading-snug">
                    {t("profile.passport.title", { defaultValue: "Gamer Passport" })}
                </h2>
                <div className="py-4 px-4 rounded-lg border border-border-subtle bg-surface-inner/40 flex items-start gap-2.5 text-xs text-text-muted leading-relaxed">
                    <LockSimple className="size-4 shrink-0 mt-0.5 text-text-faint" />
                    <span>
                        {t("profile.passport.privateNotice", {
                            defaultValue:
                                "This Steam library is private, empty, or temporarily unavailable.",
                        })}
                    </span>
                </div>
            </section>
        );
    }

    if (!passport || !passport.linked) {
        if (!isOwnProfile || !onLinkSteam) return null;

        return (
            <section className={outerClass}>
                <div className="flex flex-col gap-1.5">
                    <h2 className="text-lg font-bold tracking-tight text-text leading-snug">
                        {t("profile.passport.title", { defaultValue: "Gamer Passport" })}
                    </h2>
                    <p className="text-sm font-semibold text-text mt-2">
                        {t("profile.passport.linkCtaTitle", {
                            defaultValue: "Activate your Gamer Passport",
                        })}
                    </p>
                    <p className="text-xs text-text-muted leading-relaxed max-w-md">
                        {t("profile.passport.linkCtaDesc", {
                            defaultValue:
                                "Link your Steam account to showcase playtime, owned games, and Steam achievements.",
                        })}
                    </p>
                </div>

                <div>
                    <button
                        type="button"
                        onClick={onLinkSteam}
                        disabled={isLinking}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover disabled:opacity-60 text-primary-foreground text-xs font-semibold transition-colors cursor-pointer"
                    >
                        {isLinking ? (
                            <Spinner size={14} />
                        ) : (
                            <SteamBrandIcon className="size-3.5 shrink-0" />
                        )}
                        <span>
                            {t("profile.passport.linkCtaButton", { defaultValue: "Link Steam" })}
                        </span>
                    </button>
                </div>
            </section>
        );
    }

    const { linkedAccounts, summaryMetrics, highlights } = buildSteamPassportViewModel(
        passport,
        t
    );
    const verifiedSteamLabel = t("profile.passport.verifiedSteam", {
        defaultValue: "Verified Steam",
    });

    const header = (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
                {linkedAccounts.map((account) => {
                    const boxBase =
                        "inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-border-subtle bg-surface-inner/50 text-xs font-medium text-text min-w-0";

                    if (account.profileUrl) {
                        return (
                            <a
                                key={`${account.provider}-${account.handle}`}
                                href={account.profileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={t("profile.passport.openSteamProfile", {
                                    defaultValue: "Open Steam profile",
                                })}
                                title={verifiedSteamLabel}
                                className={`${boxBase} hover:border-border-strong hover:bg-surface-hover/60 transition-colors`}
                            >
                                <AccountAvatar
                                    key={account.avatarUrl ?? "none"}
                                    account={account}
                                />
                                <span className="truncate">{account.handle}</span>
                            </a>
                        );
                    }

                    return (
                        <span
                            key={`${account.provider}-${account.handle}`}
                            title={verifiedSteamLabel}
                            className={boxBase}
                        >
                            <AccountAvatar
                                key={account.avatarUrl ?? "none"}
                                account={account}
                            />
                            <span className="truncate">{account.handle}</span>
                        </span>
                    );
                })}
            </div>

            {(summaryMetrics.length > 0 || (isOwnProfile && onRefreshSteam)) && (
                <div className="flex items-center gap-3 shrink-0">
                    {summaryMetrics.length > 0 && (
                        <div className="flex items-center gap-3 text-xs tabular-nums">
                            {summaryMetrics.map((metric) => (
                                <span key={metric.id} className="inline-flex items-baseline gap-1">
                                    <span className="font-semibold text-text">{metric.value}</span>
                                    <span className="text-text-muted">{metric.label}</span>
                                </span>
                            ))}
                        </div>
                    )}

                    {isOwnProfile && onRefreshSteam && (
                        <button
                            type="button"
                            onClick={onRefreshSteam}
                            disabled={isRefreshing}
                            aria-label={t("profile.passport.refreshAria", {
                                defaultValue: "Refresh Steam data",
                            })}
                            className="p-1.5 rounded-md text-text-faint hover:text-text hover:bg-surface-hover/70 disabled:opacity-60 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        >
                            {isRefreshing ? (
                                <Spinner size={13} />
                            ) : (
                                <ArrowClockwise weight="bold" className="size-3.5" />
                            )}
                        </button>
                    )}
                </div>
            )}
        </div>
    );

    if (passport.isPrivateOrEmpty || !passport.stats) {
        return (
            <section className={outerClass}>
                {header}
                <div className="py-4 px-4 rounded-lg border border-border-subtle bg-surface-inner/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-text-muted leading-relaxed">
                    <div className="flex items-start gap-2.5 min-w-0">
                        <LockSimple className="size-4 shrink-0 mt-0.5 text-text-faint" />
                        <div className="space-y-0.5 min-w-0">
                            {isOwnProfile ? (
                                <>
                                    <p className="font-semibold text-text">
                                        {t("profile.steam.privateTitle", {
                                            defaultValue: "No public Steam games found",
                                        })}
                                    </p>
                                    <p className="text-xs text-text-muted leading-relaxed">
                                        {t("profile.steam.privateStep2", {
                                            defaultValue:
                                                'Set "Game details" to Public in your Steam Privacy Settings, then click Retry.',
                                        })}
                                    </p>
                                </>
                            ) : (
                                <span>
                                    {t("profile.passport.privateNotice", {
                                        defaultValue:
                                            "This Steam library is private, empty, or temporarily unavailable.",
                                    })}
                                </span>
                            )}
                        </div>
                    </div>

                    {isOwnProfile && onRefreshSteam && (
                        <button
                            type="button"
                            onClick={onRefreshSteam}
                            disabled={isRefreshing}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-border-strong hover:bg-surface-hover/70 disabled:opacity-60 text-text text-xs font-medium transition-colors cursor-pointer shrink-0 self-end sm:self-center"
                        >
                            {isRefreshing ? (
                                <Spinner size={12} />
                            ) : (
                                <ArrowClockwise weight="bold" className="size-3.5" />
                            )}
                            <span>
                                {t("profile.steam.retryLoadBtn", { defaultValue: "Retry" })}
                            </span>
                        </button>
                    )}
                </div>
            </section>
        );
    }

    return (
        <section className={outerClass}>
            {header}
            {highlights.length > 0 && <RecentlyPlayedStrip highlights={highlights} t={t} />}
        </section>
    );
}
