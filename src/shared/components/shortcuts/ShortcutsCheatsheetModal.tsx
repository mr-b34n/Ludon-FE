import { useMemo } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Keyboard as faKeyboard, Compass as faCompass, Globe as faGlobe, Newspaper as faNewspaper, Images as faImages, Bell as faBell } from "@phosphor-icons/react";
import { AppModal } from "@/shared/components/ui/AppModal";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useShortcutsStore } from "@/shared/store/useShortcutsStore";
import { ENABLE_LANGUAGE_SWITCH } from "@/shared/store/useThemeStore";
import { isMacSystem, formatKeyCap } from "@/shared/hooks/useHotkeys";

interface ShortcutDef {
    keys: string[][]; // Alternative combos or sequence
    descriptionKey: string;
    badge?: string;
    isSequence?: boolean;
}

interface ShortcutGroup {
    id: string;
    icon: typeof faKeyboard;
    titleKey: string;
    items: ShortcutDef[];
}

export const ShortcutsCheatsheetModal = () => {
    const { t } = useTranslation();
    const isMac = isMacSystem();

    const isCheatsheetOpen = useShortcutsStore((state) => state.isCheatsheetOpen);
    const closeCheatsheet = useShortcutsStore((state) => state.closeCheatsheet);

    const groups: ShortcutGroup[] = useMemo(() => [
        {
            id: "global",
            icon: faGlobe,
            titleKey: "shortcuts.groups.global",
            items: [
                {
                    keys: [["?"], ["\\"]],
                    descriptionKey: "shortcuts.items.toggleCheatsheet",
                },
                {
                    keys: [["/"]],
                    descriptionKey: "shortcuts.items.quickSearch",
                },
                {
                    keys: [["Mod", "K"]],
                    descriptionKey: "shortcuts.items.openCreatePost",
                },
                {
                    keys: [["Mod", "Enter"]],
                    descriptionKey: "shortcuts.items.submitForm",
                },
                {
                    keys: [["Esc"]],
                    descriptionKey: "shortcuts.items.closeOverlay",
                },
                {
                    keys: [["Alt", "T"]],
                    descriptionKey: "shortcuts.items.toggleTheme",
                },
                ...(ENABLE_LANGUAGE_SWITCH
                    ? [
                        {
                            keys: [["Alt", "L"]],
                            descriptionKey: "shortcuts.items.toggleLanguage",
                        },
                    ]
                    : []),
            ],
        },
        {
            id: "goto",
            icon: faCompass,
            titleKey: "shortcuts.groups.goto",
            items: [
                {
                    keys: [["G", "F"]],
                    descriptionKey: "shortcuts.items.goFeed",
                    isSequence: true,
                },
                {
                    keys: [["G", "C"]],
                    descriptionKey: "shortcuts.items.goCommunity",
                    isSequence: true,
                },
                {
                    keys: [["G", "G"]],
                    descriptionKey: "shortcuts.items.goGame",
                    isSequence: true,
                },
                {
                    keys: [["G", "P"]],
                    descriptionKey: "shortcuts.items.goProfile",
                    isSequence: true,
                },
                {
                    keys: [["G", "N"]],
                    descriptionKey: "shortcuts.items.goNotifications",
                    isSequence: true,
                },
                {
                    keys: [["G", "A"]],
                    descriptionKey: "shortcuts.items.goAccount",
                    isSequence: true,
                },
            ],
        },
        {
            id: "feed",
            icon: faNewspaper,
            titleKey: "shortcuts.groups.feed",
            items: [
                {
                    keys: [["J"], ["K"]],
                    descriptionKey: "shortcuts.items.navPosts",
                },
                {
                    keys: [["A"]],
                    descriptionKey: "shortcuts.items.upvotePost",
                },
                {
                    keys: [["Z"]],
                    descriptionKey: "shortcuts.items.downvotePost",
                },
                {
                    keys: [["P"]],
                    descriptionKey: "shortcuts.items.pinPost",
                },
                {
                    keys: [["B"]],
                    descriptionKey: "shortcuts.items.bookmarkPost",
                },
            ],
        },
        {
            id: "media",
            icon: faImages,
            titleKey: "shortcuts.groups.media",
            items: [
                {
                    keys: [["ArrowLeft"], ["ArrowRight"]],
                    descriptionKey: "shortcuts.items.navImages",
                },
                {
                    keys: [["Esc"]],
                    descriptionKey: "shortcuts.items.closeMedia",
                },
            ],
        },
        {
            id: "notifications-tabs",
            icon: faBell,
            titleKey: "shortcuts.groups.notificationsTabs",
            items: [
                {
                    keys: [["Shift", "M"]],
                    descriptionKey: "shortcuts.items.markAllRead",
                },
                {
                    keys: [["1"], ["2"], ["3"], ["4"], ["5"], ["6"]],
                    descriptionKey: "shortcuts.items.quickTabs",
                },
            ],
        },
    ], []);

    const renderKeycap = (key: string) => {
        const label = formatKeyCap(key, isMac);
        return (
            <kbd
                key={key}
                className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 text-[11px] font-mono font-bold bg-surface-hover/90 text-text border border-border/80 rounded shadow-xs select-none"
            >
                {label}
            </kbd>
        );
    };

    const renderCombos = (item: ShortcutDef) => {
        if (item.isSequence) {
            return (
                <div className="flex items-center gap-1 shrink-0">
                    {renderKeycap(item.keys[0][0])}
                    <span className="text-[10px] text-text-faint font-semibold mx-0.5">{t("shortcuts.then")}</span>
                    {renderKeycap(item.keys[0][1])}
                </div>
            );
        }

        return (
            <div className="flex flex-wrap items-center gap-1 shrink-0 justify-end">
                {item.keys.map((combo, comboIdx) => (
                    <div key={comboIdx} className="flex items-center gap-1">
                        {comboIdx > 0 && <span className="text-text-faint text-[10px] mx-0.5">/</span>}
                        {combo.map((key, keyIdx) => (
                            <span key={keyIdx} className="inline-flex items-center gap-0.5">
                                {keyIdx > 0 && <span className="text-text-muted text-[10px]">+</span>}
                                {renderKeycap(key)}
                            </span>
                        ))}
                    </div>
                ))}
            </div>
        );
    };

    // Split groups into 2 balanced columns
    const col1Groups = groups.filter((g) => g.id === "global" || g.id === "feed");
    const col2Groups = groups.filter((g) => g.id === "goto" || g.id === "media" || g.id === "notifications-tabs");

    const renderGroup = (group: ShortcutGroup) => (
        <div key={group.id} className="space-y-2">
            <div className="flex items-center gap-2 pb-1.5 border-b border-border/50">
                <FontAwesomeIcon icon={group.icon} className="text-primary text-xs" />
                <h3 className="font-bold text-[11px] uppercase tracking-wider text-text-faint">
                    {t(group.titleKey)}
                </h3>
            </div>

            <div className="divide-y divide-border/25">
                {group.items.map((item, idx) => (
                    <div
                        key={idx}
                        className="flex items-center justify-between gap-3 py-2 px-1 hover:bg-surface-inner/60 rounded-md transition-colors"
                    >
                        <span className="text-xs text-text-muted hover:text-text font-medium leading-tight">
                            {t(item.descriptionKey)}
                        </span>
                        {renderCombos(item)}
                    </div>
                ))}
            </div>
        </div>
    );

    return (
        <AppModal
            isOpen={isCheatsheetOpen}
            onClose={closeCheatsheet}
            title={t("shortcuts.title")}
            subtitle={t("shortcuts.detectedOs", {
                os: isMac ? "macOS (⌘ Cmd)" : "Windows / Linux (Ctrl)",
            })}
            icon={<FontAwesomeIcon icon={faKeyboard} className="text-primary" />}
            maxWidth="2xl"
            overlayId="shortcuts-cheatsheet-modal"
            overlayPriority={200}
            panelClassName="select-none"
            bodyClassName="p-6 scrollbar-thin space-y-0"
            footerClassName="justify-between text-[11px] text-text-muted py-3"
            footer={
                <>
                    <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        <span>{t("shortcuts.footerTip")}</span>
                    </div>
                    <span className="font-mono text-text-faint text-[10px]">{t("shortcuts.footerBrand")}</span>
                </>
            }
        >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                {/* Column 1: Global + Feed */}
                <div className="space-y-6">
                    {col1Groups.map(renderGroup)}
                </div>

                {/* Column 2: Go-to + Media + Tabs */}
                <div className="space-y-6">
                    {col2Groups.map(renderGroup)}
                </div>
            </div>
        </AppModal>
    );
};
