import type { ProfileTab } from "../types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";
import { AppIcon } from "@/shared/components/ui/Icon";
import { DropdownMenu, TabBar, type DropdownMenuItem } from "@/shared/components/ui";
import { Link as LinkIcon, Flag, Prohibit } from "@phosphor-icons/react";
import { toast } from "@/shared/store/useToastStore";

interface ProfileTabBarProps {
    activeTab: ProfileTab;
    onChange: (tab: ProfileTab) => void;
    showCommunities?: boolean;
    showAchievements?: boolean;
    showGuestbook?: boolean;
    showBookmarks?: boolean;
    isOwnProfile?: boolean;
    isBlocked?: boolean;
    onReportUser?: () => void;
    onBlockUser?: () => void;
    t: TranslateFn;
}

export const ProfileTabBar = ({
    activeTab,
    onChange,
    showCommunities = true,
    showAchievements = true,
    showGuestbook = true,
    showBookmarks = true,
    isOwnProfile = false,
    isBlocked = false,
    onReportUser,
    onBlockUser,
    t,
}: ProfileTabBarProps) => {
    const tabs: { id: ProfileTab; label: string }[] = [
        { id: "games", label: t("profile.tabs.passport", { defaultValue: "Passport" }) },
        { id: "posts", label: t("profile.tabs.posts") },
        ...(showCommunities ? [{ id: "communities" as ProfileTab, label: t("profile.tabs.communities") }] : []),
        { id: "friends", label: t("profile.friendsWidgetTitle") },
        ...(showAchievements ? [{ id: "achievements" as ProfileTab, label: t("profile.tabs.achievements") }] : []),
        ...(showBookmarks ? [{ id: "bookmarks" as ProfileTab, label: t("common.bookmark") }] : []),
        ...(showGuestbook ? [{ id: "guestbook" as ProfileTab, label: t("profile.guestbookTitle") }] : []),
    ];

    const handleShare = async () => {
        const url = window.location.href;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(url);
                toast.success(t("profile.urlCopied", { defaultValue: "Đã sao chép liên kết hồ sơ" }));
                return;
            }
            const textarea = document.createElement("textarea");
            textarea.value = url;
            textarea.setAttribute("readonly", "");
            textarea.style.position = "fixed";
            textarea.style.opacity = "0";
            document.body.appendChild(textarea);
            textarea.select();
            const ok = document.execCommand("copy");
            document.body.removeChild(textarea);
            if (ok) {
                toast.success(t("profile.urlCopied", { defaultValue: "Đã sao chép liên kết hồ sơ" }));
            } else {
                toast.error(t("profile.urlCopyFailed", { defaultValue: "Không thể sao chép liên kết" }));
            }
        } catch {
            toast.error(t("profile.urlCopyFailed", { defaultValue: "Không thể sao chép liên kết" }));
        }
    };

    const overflowMenuItems: DropdownMenuItem[] = [
        {
            id: "copy-link",
            label: t("profile.copyProfileLink"),
            icon: <AppIcon icon={LinkIcon} className="text-text-muted w-4" />,
            onClick: () => {
                void handleShare();
            },
        },
        {
            id: "report-user",
            label: t("profile.reportUser"),
            icon: <AppIcon icon={Flag} className="w-4" />,
            tone: "danger",
            onClick: () => {
                onReportUser?.();
            },
        },
        ...(!isBlocked && onBlockUser
            ? [
                  {
                      id: "block-user",
                      label: t("profile.blockUser", { defaultValue: "Block user" }),
                      icon: <AppIcon icon={Prohibit} className="w-4" />,
                      tone: "danger" as const,
                      onClick: () => {
                          onBlockUser();
                      },
                  },
              ]
            : []),
    ];

    return (
        <div className="sticky -top-3 z-30 bg-bg/98 backdrop-blur-md pt-3 pb-2.5 border-b border-border/30 flex items-center justify-between gap-2 w-full">
            <TabBar
                items={tabs}
                value={activeTab}
                onChange={onChange}
                ariaLabel={t("profile.title", { defaultValue: "Profile sections" })}
                variant="pill"
                layout="scroll"
                elevated
            />

            {!isOwnProfile && (
                <div className="shrink-0">
                    <DropdownMenu
                        items={overflowMenuItems}
                        triggerVariant="vertical"
                        triggerAriaLabel={t("profile.moreOptions")}
                        triggerClassName="w-9 h-9 bg-surface/95 backdrop-blur-md shadow-md"
                        menuClassName="w-48"
                    />
                </div>
            )}
        </div>
    );
};
