import { useRouterState } from "@tanstack/react-router";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { env } from "@/shared/config/env";

export function resolveVercelRoute(
    routeId: string | undefined,
    fullPath: string | undefined,
    pathname: string,
): string {
    if (!fullPath || routeId === "__root__" || routeId === "/_layout") {
        return pathname;
    }

    const normalized = fullPath
        .replace(/\/\$(?=\/|$)/g, "/[...splat]")
        .replace(/\/\$([^/]+)/g, "/[$1]")
        .replace(/\/+$/, "");

    return normalized || "/";
}

function VercelObservabilityInner() {
    const path = useRouterState({
        select: (state) => state.location.pathname,
    });
    const route = useRouterState({
        select: (state) => {
            const leaf = state.matches[state.matches.length - 1];
            return resolveVercelRoute(
                leaf?.routeId,
                leaf?.fullPath,
                state.location.pathname,
            );
        },
    });

    return (
        <>
            <SpeedInsights route={route} />
            <Analytics route={route} path={path} />
        </>
    );
}

export function VercelObservability() {
    if (!env.VITE_ENABLE_VERCEL_OBSERVABILITY) {
        return null;
    }
    return <VercelObservabilityInner />;
}
