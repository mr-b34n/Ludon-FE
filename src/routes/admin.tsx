import { createFileRoute, redirect } from "@tanstack/react-router";
import {
    getAdminAppUrl,
    isAdminSubdomain,
    isMainProductionHost,
} from "@/shared/config/adminHost";

export const Route = createFileRoute("/admin")({
    beforeLoad: ({ location }) => {
        if (isAdminSubdomain()) {
            throw redirect({
                to: "/",
                search: location.search,
                replace: true,
            });
        }

        if (isMainProductionHost() && typeof window !== "undefined") {
            const tab =
                new URLSearchParams(location.searchStr).get("tab") ?? undefined;
            window.location.replace(getAdminAppUrl(tab));
        }
    },
});
