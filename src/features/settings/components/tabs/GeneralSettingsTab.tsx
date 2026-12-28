import { CheckCircle as CheckCircle2 } from '@phosphor-icons/react';
import { useTranslation } from '@/shared/hooks/useTranslate';
import { ENABLE_LANGUAGE_SWITCH } from '@/shared/store/useThemeStore';
import { SectionHeader } from '@/shared/components/ui';
import { cn } from '@/shared/utils/cn';

interface GeneralSettingsTabProps {
    theme: string;
    themeMode: 'auto' | 'dark' | 'light';
    language: string;
    onUpdateTheme: (mode: 'auto' | 'dark' | 'light') => void;
    onToggleLanguage: () => void;
}

export function GeneralSettingsTab({
    theme,
    themeMode,
    language,
    onUpdateTheme,
    onToggleLanguage,
}: GeneralSettingsTabProps) {
    const { t } = useTranslation();

    const themeOptions = [
        {
            id: 'auto' as const,
            label: t('settings.general.autoMode'),
            shortDesc: `${t('settings.general.autoModeShortDesc')} (${theme === 'dark' ? t('settings.general.darkShort') : t('settings.general.lightShort')})`,
            preview: (
                <div className="w-full h-22 rounded-xl overflow-hidden flex shadow-md relative select-none">
                    <div className="w-1/2 h-full bg-[#050607] p-2.5 flex flex-col justify-between">
                        <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full bg-primary" />
                            <div className="w-8 h-1.5 rounded-full bg-primary/40" />
                        </div>
                        <div className="space-y-1.5 p-1 rounded bg-[#121518]">
                            <div className="w-full h-1.5 rounded-full bg-white/30" />
                            <div className="w-2/3 h-1.5 rounded-full bg-white/15" />
                        </div>
                    </div>
                    <div className="w-1/2 h-full bg-[#F1F5F9] p-2.5 flex flex-col justify-between border-l border-slate-300">
                        <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full bg-primary" />
                            <div className="w-8 h-1.5 rounded-full bg-primary" />
                        </div>
                        <div className="space-y-1.5 p-1 rounded bg-white shadow-xs">
                            <div className="w-full h-1.5 rounded-full bg-slate-500" />
                            <div className="w-2/3 h-1.5 rounded-full bg-slate-400" />
                        </div>
                    </div>
                </div>
            ),
        },
        {
            id: 'dark' as const,
            label: t('settings.general.darkMode', { defaultValue: 'Dark Mode' }),
            shortDesc: t('settings.general.darkModeShortDesc', { defaultValue: 'Easy on the eyes for night play' }),
            preview: (
                <div className="w-full h-22 rounded-xl overflow-hidden bg-[#000000] p-2.5 flex flex-col justify-between shadow-md select-none">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full bg-primary" />
                            <div className="w-10 h-1.5 rounded-full bg-primary/50" />
                        </div>
                        <span className="size-2 rounded-full bg-emerald-400 ring-2 ring-emerald-500/20" />
                    </div>
                    <div className="space-y-1.5 p-2 rounded-lg bg-[#121518]">
                        <div className="w-full h-1.5 rounded-full bg-white/40" />
                        <div className="w-3/5 h-1.5 rounded-full bg-primary/40" />
                    </div>
                </div>
            ),
        },
        {
            id: 'light' as const,
            label: t('settings.general.lightMode', { defaultValue: 'Light Mode' }),
            shortDesc: t('settings.general.lightModeShortDesc', { defaultValue: 'Crisp daytime appearance' }),
            preview: (
                <div className="w-full h-22 rounded-xl overflow-hidden bg-[#F8FAFC] p-2.5 flex flex-col justify-between shadow-md select-none border border-slate-200">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full bg-[#0076db]" />
                            <div className="w-10 h-1.5 rounded-full bg-[#0076db]" />
                        </div>
                        <span className="size-2 rounded-full bg-emerald-500 ring-2 ring-emerald-600/20" />
                    </div>
                    <div className="space-y-1.5 p-2 rounded-lg bg-white shadow-xs">
                        <div className="w-full h-1.5 rounded-full bg-slate-700" />
                        <div className="w-3/5 h-1.5 rounded-full bg-primary/40" />
                    </div>
                </div>
            ),
        },
    ];

    return (
        <div className="space-y-8 animate-tab-enter">
            {/* Theme Section */}
            <div className="space-y-3.5">
                <SectionHeader
                    headingAs="h2"
                    title={t('settings.general.appearance', { defaultValue: 'Appearance' })}
                    subtitle={t('settings.general.appearanceDesc', { defaultValue: 'Choose the color mode that fits your lighting and comfort.' })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {themeOptions.map((opt) => {
                        const isSelected = themeMode === opt.id;

                        return (
                            <button
                                key={opt.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => {
                                    if (!isSelected) onUpdateTheme(opt.id);
                                }}
                                className={cn(
                                    "p-3.5 rounded-2xl text-left transition-[background-color,color,box-shadow] duration-200 cursor-pointer flex flex-col justify-between gap-3 relative select-none group",
                                    isSelected
                                        ? "bg-surface-inner ring-2 ring-primary text-text shadow-lg shadow-primary/10"
                                        : "bg-surface-inner/80 hover:bg-surface-hover text-text-muted hover:text-text shadow-sm"
                                )}
                            >
                                {opt.preview}

                                <div className="space-y-1 w-full pt-1">
                                    <div className={cn("text-xs font-bold", isSelected ? "text-text" : "text-text-muted group-hover:text-text")}>
                                        {opt.label}
                                    </div>
                                    <p className="text-[11px] text-text-muted leading-relaxed">
                                        {opt.shortDesc}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Language Section (temporarily disabled while defaulting to English) */}
            {ENABLE_LANGUAGE_SWITCH && (
            <div className="space-y-3.5">
                <SectionHeader
                    headingAs="h2"
                    title={t('settings.general.languageLabel', { defaultValue: 'Display Language' })}
                    subtitle={t('settings.general.languageDesc', { defaultValue: 'Choose the language used across Ludon.' })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* English */}
                    <button
                        type="button"
                        onClick={() => {
                            if (language !== 'en') onToggleLanguage();
                        }}
                        className={cn(
                            "p-4 rounded-2xl flex items-center justify-between transition-[background-color,color,box-shadow] duration-150 cursor-pointer text-left select-none",
                            language === 'en'
                                ? "bg-surface-inner ring-2 ring-primary text-text shadow-lg shadow-primary/10"
                                : "bg-surface-inner/80 hover:bg-surface-hover text-text-muted hover:text-text shadow-sm"
                        )}
                    >
                        <div className="min-w-0">
                            <div className={cn("text-xs font-bold", language === 'en' ? "text-text" : "text-text-muted")}>
                                {t('settings.general.langEn', { defaultValue: 'English' })}
                            </div>
                            <div className="text-[11px] text-text-muted mt-0.5">
                                {t('settings.general.langEnDesc', { defaultValue: 'English (International)' })}
                            </div>
                        </div>

                        {language === 'en' ? (
                            <CheckCircle2 className="size-5 text-primary shrink-0" />
                        ) : (
                            <span className="text-[11px] font-semibold text-text-muted px-2.5 py-1 rounded-lg bg-surface hover:text-text">
                                {t('settings.general.selectLang', { defaultValue: 'Select' })}
                            </span>
                        )}
                    </button>
                </div>
            </div>
            )}
        </div>
    );
}
