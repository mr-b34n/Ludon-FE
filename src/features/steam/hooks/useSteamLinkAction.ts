import { useCallback, useState } from "react";
import { useInitSteamLinkMutation } from "@/shared/api/useQueries";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { classifySteamLinkInitError, isSafeSteamRedirectUrl } from "../utils/steamLinkHelpers";

export interface UseSteamLinkActionResult {
    isLinking: boolean;
    startSteamLink: (redirectPath?: string) => Promise<void>;
}

/**
 * Initiates Steam OpenID 2.0 linking, validates the returned URL, and redirects safely.
 */
export function useSteamLinkAction(): UseSteamLinkActionResult {
    const { t } = useTranslation();
    const { mutateAsync, isPending } = useInitSteamLinkMutation();
    const [isRedirecting, setIsRedirecting] = useState(false);

    const startSteamLink = useCallback(
        async (redirectPath?: string) => {
            if (isRedirecting || isPending) return;
            setIsRedirecting(true);
            try {
                const res = await mutateAsync(redirectPath ? { redirectPath } : undefined);
                if (!res?.url || !isSafeSteamRedirectUrl(res.url)) {
                    toast.error(t("steam.initError"));
                    setIsRedirecting(false);
                    return;
                }
                window.location.assign(res.url);
            } catch (err) {
                const candidateStatus =
                    err && typeof err === "object" && "status" in err
                        ? (err as { status?: unknown }).status
                        : undefined;
                if (candidateStatus === 409) {
                    toast.error(t("steam.callback.errors.userAlreadyLinked"));
                    setIsRedirecting(false);
                    return;
                }
                const errorKind = classifySteamLinkInitError(err);
                if (errorKind === "disabled") {
                    toast.error(t("steam.callback.errors.linkDisabled"));
                } else if (errorKind === "rate_limited") {
                    const rateLimitMsg =
                        err &&
                        typeof err === "object" &&
                        "message" in err &&
                        typeof (err as { message?: unknown }).message === "string"
                            ? (err as { message: string }).message.trim()
                            : "";
                    toast.error(rateLimitMsg || t("steam.initError"));
                } else {
                    toast.error(t("steam.initError"));
                }
                setIsRedirecting(false);
            }
        },
        [isPending, isRedirecting, mutateAsync, t]
    );

    return {
        isLinking: isRedirecting || isPending,
        startSteamLink,
    };
}
