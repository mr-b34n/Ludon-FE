import { useTranslation } from "@/shared/hooks/useTranslate";
import type { GameExtensionSlotProps } from "../../types";

export const HallownestTitleOrnament = ({
    centered = false,
}: GameExtensionSlotProps & { centered?: boolean }) => {
    const { t } = useTranslation();

    return (
        <div
            aria-hidden="true"
            data-game-slot="hollow-knight-title-ornament"
            className={
                centered
                    ? "flex flex-col items-center text-center gap-2 w-full max-w-[340px] mx-auto select-none pointer-events-none"
                    : "flex flex-col gap-2 max-w-[320px] select-none pointer-events-none"
            }
        >
            <svg
                viewBox="0 0 320 14"
                fill="none"
                className="w-full h-[14px]"
                style={{ color: "var(--hk-gold)" }}
                aria-hidden="true"
            >
                <path
                    d="M4 7H144"
                    stroke="currentColor"
                    strokeWidth="0.9"
                    strokeOpacity="0.45"
                    pathLength={1}
                    className="hk-ornament-line"
                />
                <path
                    d="M160 2.5L164.5 7L160 11.5L155.5 7L160 2.5Z"
                    stroke="currentColor"
                    strokeWidth="0.95"
                    strokeOpacity="0.72"
                />
                <circle cx="160" cy="7" r="1.3" fill="currentColor" opacity="0.82" />
                <path
                    d="M176 7H316"
                    stroke="currentColor"
                    strokeWidth="0.9"
                    strokeOpacity="0.45"
                    pathLength={1}
                    className="hk-ornament-line"
                />
            </svg>

            <span
                className="hk-font-display text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.26em] leading-none"
                style={{ color: "var(--hk-gold)" }}
            >
                {t("game.hollowKnight.subtitle")}
            </span>
        </div>
    );
};
