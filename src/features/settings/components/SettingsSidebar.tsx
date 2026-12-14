import type { NavTabItem, SettingsTab } from '../types';
import { useTranslation } from '@/shared/hooks/useTranslate';
import {
    TabBar,
    SidebarNavList,
    type TabBarItem,
    type SidebarNavSection,
} from '@/shared/components/ui';

export type { NavTabItem };

interface SettingsSidebarProps {
    tabs: NavTabItem[];
    activeTab: SettingsTab;
    onTabChange: (tab: SettingsTab) => void;
}

export function SettingsSidebar({
    tabs,
    activeTab,
    onTabChange,
}: SettingsSidebarProps) {
    const { t } = useTranslation();

    const mobileItems: TabBarItem<SettingsTab>[] = tabs.map((tab) => {
        const Icon = tab.icon;
        return {
            id: tab.id,
            label: tab.label,
            icon: <Icon className="size-3.5 shrink-0" />,
        };
    });

    const desktopSections: SidebarNavSection<SettingsTab>[] = [
        {
            id: 'settings-nav',
            items: tabs.map((tab) => {
                const Icon = tab.icon;
                return {
                    id: tab.id,
                    label: tab.label,
                    description: tab.desc,
                    icon: <Icon className="size-4" />,
                };
            }),
        },
    ];

    return (
        <>
            {/* Mobile / Tablet: Smooth Horizontal Scroll TabBar */}
            <div className="lg:hidden w-full pb-2">
                <TabBar<SettingsTab>
                    items={mobileItems}
                    value={activeTab}
                    onChange={onTabChange}
                    ariaLabel={t('settings.sidebar.mobileNavAria')}
                    variant="segmented"
                    layout="scroll"
                    size="md"
                    className="w-full"
                />
            </div>

            {/* Desktop: Vertical Navigation List */}
            <aside
                aria-label={t('settings.sidebar.desktopNavAria')}
                className="hidden lg:flex flex-col w-64 xl:w-72 shrink-0 select-none sticky top-20"
            >
                <SidebarNavList<SettingsTab>
                    sections={desktopSections}
                    value={activeTab}
                    onChange={onTabChange}
                    showChevron
                    ariaLabel={t('settings.sidebar.desktopNavAria')}
                />
            </aside>
        </>
    );
}
