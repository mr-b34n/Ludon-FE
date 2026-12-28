import { useLocation, useNavigate } from "@tanstack/react-router";
import {
    GameController,
    House,
    Users,
    UsersThree,
} from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";

export const MobileBottomNav = () => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const { t } = useTranslation();

    const items = [
        {
            id: "home",
            to: "/" as const,
            label: t("common.home", { defaultValue: "Home" }),
            icon: House,
            isActive: pathname === "/",
        },
        {
            id: "game",
            to: "/game" as const,
            label: t("common.game", { defaultValue: "Games" }),
            icon: GameController,
            isActive: pathname.startsWith("/game"),
        },
        {
            id: "community",
            to: "/community" as const,
            label: t("common.community", { defaultValue: "Communities" }),
            icon: Users,
            isActive: pathname.startsWith("/community") && !pathname.includes("manage-"),
        },
        {
            id: "squad",
            to: "/squad" as const,
            label: t("common.squad", { defaultValue: "Squad" }),
            icon: UsersThree,
            isActive: pathname.startsWith("/squad"),
        },
    ];

    return (
        <nav
            aria-label={t("common.navigation", { defaultValue: "Navigation" })}
            className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-surface/95 backdrop-blur-md border-t border-border pb-[env(safe-area-inset-bottom)]"
        >
            <div className="grid grid-cols-4">
                {items.map((item) => {
                    const Icon = item.icon;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            aria-current={item.isActive ? "page" : undefined}
                            onClick={() => navigate({ to: item.to })}
                            className={cn(
                                "min-h-[52px] py-1.5 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/70",
                                item.isActive
                                    ? "text-primary"
                                    : "text-text-muted hover:text-text"
                            )}
                        >
                            <Icon
                                className="w-5 h-5 shrink-0"
                                weight={item.isActive ? "fill" : "bold"}
                                aria-hidden="true"
                            />
                            <span className="truncate max-w-[84px] leading-none">
                                {item.label}
                            </span>
                        </button>
                    );
                })}
            </div>
        </nav>
    );
};
