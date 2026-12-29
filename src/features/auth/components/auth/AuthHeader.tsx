import { ArrowLeft, Globe, Monitor, Moon, Sun } from "@phosphor-icons/react";
import { LudonLogo } from "@/shared/components/logo/LudonLogo";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import { ENABLE_LANGUAGE_SWITCH } from "@/shared/store/useThemeStore";

interface AuthHeaderProps {
    isExiting: boolean;
    language: string;
    themeMode: string;
    onGoHome: () => void;
    onToggleLanguage: () => void;
    onCycleTheme: () => void;
    t: TranslateFn;
}

export function AuthHeader({
    isExiting,
    language,
    themeMode,
    onGoHome,
    onToggleLanguage,
    onCycleTheme,
    t,
}: AuthHeaderProps) {
    return (
        <header
            className={`relative z-20 w-full max-w-5xl mx-auto px-4 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between transition-opacity duration-300 ${
                isExiting ? "opacity-0 pointer-events-none" : "opacity-100"
            }`}
        >
            <button
                type="button"
                onClick={onGoHome}
                className="flex items-center gap-2.5 group cursor-pointer transition-opacity hover:opacity-90 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                title={t("common.home", { defaultValue: "Trang chủ" })}
            >
                <LudonLogo size="md" />
            </button>

            <div className="flex items-center gap-1 p-1 rounded-full bg-surface-inner border border-border/60">
                {ENABLE_LANGUAGE_SWITCH && (
                    <>
                        <button
                            type="button"
                            onClick={onToggleLanguage}
                            title={t("common.switchLanguage", { defaultValue: "Switch language" })}
                            className="h-8 px-2.5 rounded-full flex items-center gap-1 text-xs font-bold text-text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        >
                            <Globe className="w-3.5 h-3.5" />
                            <span>{language.toUpperCase()}</span>
                        </button>

                        <div className="w-px h-3.5 bg-border/60" />
                    </>
                )}

                <button
                    type="button"
                    onClick={onCycleTheme}
                    aria-label={t("settings.general.appearance")}
                    title={`${t("settings.general.appearance")}: ${
                        themeMode === "dark"
                            ? t("common.themeDark")
                            : themeMode === "light"
                              ? t("common.themeLight")
                              : t("common.themeAuto")
                    }`}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    {themeMode === "dark" ? (
                        <Moon className="w-3.5 h-3.5" />
                    ) : themeMode === "light" ? (
                        <Sun className="w-3.5 h-3.5" />
                    ) : (
                        <Monitor className="w-3.5 h-3.5" />
                    )}
                </button>

                <div className="w-px h-3.5 bg-border/60" />

                <button
                    type="button"
                    onClick={onGoHome}
                    title={t("common.home", { defaultValue: "Trang chủ" })}
                    className="flex h-8 px-2.5 rounded-full items-center gap-1 text-xs font-medium text-text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
                    <span>{t("common.home", { defaultValue: "Trang chủ" })}</span>
                </button>
            </div>
        </header>
    );
}
