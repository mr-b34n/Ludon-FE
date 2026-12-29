import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { QUERY_KEYS } from "@/shared/api/useQueries";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import {
    getSteamCallbackToastDescriptor,
    parseSteamCallbackParams,
    stripSteamCallbackParams,
} from "../utils/steamLinkHelpers";

export interface UseSteamCallbackFeedbackOptions {
    enabled: boolean;
    onLinked?: (steamId?: string) => void;
}

/**
 * Processes Steam OpenID callback query parameters once per callback search string,
 * displays feedback, invalidates affected caches on success, and strips Steam params from the URL.
 */
export function useSteamCallbackFeedback({
    enabled,
    onLinked,
}: UseSteamCallbackFeedbackOptions): void {
    const queryClient = useQueryClient();
    const { t } = useTranslation();
    const processedSearchRef = useRef<string | null>(null);
    const onLinkedRef = useRef(onLinked);

    useEffect(() => {
        onLinkedRef.current = onLinked;
    }, [onLinked]);

    useEffect(() => {
        if (!enabled || typeof window === "undefined") return;

        const search = window.location.search;
        if (!search || processedSearchRef.current === search) return;

        const parsed = parseSteamCallbackParams(search);
        if (!parsed) return;

        processedSearchRef.current = search;

        const cleanSearch = stripSteamCallbackParams(search);
        const nextUrl = `${window.location.pathname}${cleanSearch}${window.location.hash}`;
        window.history.replaceState(window.history.state, "", nextUrl);

        const descriptor = getSteamCallbackToastDescriptor(parsed);
        const message = t(descriptor.key);
        if (parsed.status === "linked") {
            toast.success(message);
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.steamStatus });
            void queryClient.invalidateQueries({ queryKey: ["users", "steam-library"] });
            void queryClient.invalidateQueries({ queryKey: ["profiles", "passport"] });
            onLinkedRef.current?.(parsed.steamId);
        } else {
            toast.error(message);
        }
    }, [enabled, queryClient, t]);
}
