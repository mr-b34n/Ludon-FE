import {
    Chat as MessageSquare,
    ArrowElbowDownRight as CornerDownRight,
    Heart,
    At as AtSign,
    Users,
    Checks as CheckCheck,
    BellSlash as BellOff,
    Envelope as Mail,
    Bell,
} from '@phosphor-icons/react';
import { useTranslation } from '@/shared/hooks/useTranslate';
import { Switch, Button, SectionHeader, SettingRow } from '@/shared/components/ui';
import { AppIcon } from '@/shared/components/ui/Icon';

interface NotificationSettings {
    comments: boolean;
    replies: boolean;
    likes: boolean;
    mentions: boolean;
    communityActivity: boolean;
    email?: boolean;
    push?: boolean;
}

interface NotificationsSettingsTabProps {
    notifications: NotificationSettings;
    isSaving?: boolean;
    onUpdateNotifications: (notifications: NotificationSettings) => void;
}

export function NotificationsSettingsTab({
    notifications,
    isSaving = false,
    onUpdateNotifications,
}: NotificationsSettingsTabProps) {
    const { t } = useTranslation();

    const directInteractions = [
        {
            key: 'comments' as const,
            icon: MessageSquare,
            iconClass: 'bg-primary/15 text-primary',
            label: t('settings.notifications.comments', { defaultValue: 'Bình luận mới trong bài viết' }),
            desc: t('settings.notifications.commentsDesc', { defaultValue: 'Nhận thông báo khi ai đó bình luận bài viết của bạn' }),
        },
        {
            key: 'replies' as const,
            icon: CornerDownRight,
            iconClass: 'bg-cyan-500/15 text-cyan-400',
            label: t('settings.notifications.replies', { defaultValue: 'Phản hồi bình luận của bạn' }),
            desc: t('settings.notifications.repliesDesc', { defaultValue: 'Nhận thông báo khi ai đó trả lời trực tiếp bình luận của bạn' }),
        },
        {
            key: 'likes' as const,
            icon: Heart,
            iconClass: 'bg-rose-500/15 text-rose-400',
            label: t('settings.notifications.likes', { defaultValue: 'Lượt thích bài viết & bình luận' }),
            desc: t('settings.notifications.likesDesc', { defaultValue: 'Nhận thông báo khi nội dung của bạn nhận lượt thích' }),
        },
        {
            key: 'mentions' as const,
            icon: AtSign,
            iconClass: 'bg-purple-500/15 text-purple-400',
            label: t('settings.notifications.mentions', { defaultValue: 'Thẻ nhắc tên (@Mentions)' }),
            desc: t('settings.notifications.mentionsDesc', { defaultValue: 'Nhận thông báo khi có người nhắc đến tên người dùng của bạn' }),
        },
    ];

    const communityInteractions = [
        {
            key: 'communityActivity' as const,
            icon: Users,
            iconClass: 'bg-amber-500/15 text-amber-400',
            label: t('settings.notifications.communityActivity', { defaultValue: 'Hoạt động từ Cộng đồng' }),
            desc: t('settings.notifications.communityActivityDesc', { defaultValue: 'Nhận thông tin cập nhật từ các hội nhóm và cộng đồng bạn đã tham gia' }),
        },
    ];

    const allEnabled = [
        notifications.comments,
        notifications.replies,
        notifications.likes,
        notifications.mentions,
        notifications.communityActivity,
        notifications.email ?? true,
        notifications.push ?? true,
    ].every(Boolean);

    const handleToggleAll = () => {
        if (isSaving) return;
        const targetState = !allEnabled;
        onUpdateNotifications({
            comments: targetState,
            replies: targetState,
            likes: targetState,
            mentions: targetState,
            communityActivity: targetState,
            email: targetState,
            push: targetState,
        });
    };

    return (
        <div className="space-y-8 animate-tab-enter">
            {/* Global Notification Toggle Header */}
            <div className="p-4 rounded-2xl bg-surface-inner/80 shadow-xs">
                <SectionHeader
                    title={t('settings.notifications.title', { defaultValue: 'Cài đặt Thông báo' })}
                    subtitle={t('settings.notifications.sub', { defaultValue: 'Tùy chọn tất cả thông báo tương tác, cộng đồng và kênh gửi' })}
                    action={
                        <Button
                            type="button"
                            variant="secondary"
                            size="xs"
                            disabled={isSaving}
                            onClick={handleToggleAll}
                            className="font-bold bg-surface hover:bg-surface-hover text-text shrink-0"
                        >
                            {allEnabled ? (
                                <>
                                    <BellOff className="size-3.5 text-rose-400" />
                                    <span>{t('settings.notifications.disableAll', { defaultValue: 'Tắt tất cả' })}</span>
                                </>
                            ) : (
                                <>
                                    <CheckCheck weight="bold" className="size-3.5 text-primary" />
                                    <span>{t('settings.notifications.enableAll', { defaultValue: 'Bật tất cả' })}</span>
                                </>
                            )}
                        </Button>
                    }
                />
            </div>

            {/* Direct Interactions Group */}
            <div className="space-y-3">
                <SectionHeader
                    title={t('settings.notifications.directSection', { defaultValue: 'Tương tác trực tiếp' })}
                    subtitle={t('settings.notifications.directSectionDesc', { defaultValue: 'Thông báo khi có người tương tác với bài viết, bình luận hoặc nhắc tên bạn' })}
                />

                <div className="space-y-2">
                    {directInteractions.map((item) => (
                        <SettingRow
                            key={item.key}
                            title={item.label}
                            description={item.desc}
                            icon={<AppIcon icon={item.icon} className="size-4.5" />}
                            iconClassName={`${item.iconClass} shadow-xs`}
                            className="hover:bg-surface-hover transition-colors shadow-xs"
                            control={
                                <Switch
                                    checked={notifications[item.key]}
                                    onCheckedChange={(val) =>
                                        onUpdateNotifications({ ...notifications, [item.key]: val })
                                    }
                                    aria-label={item.label}
                                />
                            }
                        />
                    ))}
                </div>
            </div>

            {/* Community Activity Group */}
            <div className="space-y-3">
                <SectionHeader
                    title={t('settings.notifications.communitySection', { defaultValue: 'Hoạt động Cộng đồng' })}
                    subtitle={t('settings.notifications.communitySectionDesc', { defaultValue: 'Thông báo về các cập nhật và thảo luận từ các cộng đồng đã tham gia' })}
                />

                <div className="space-y-2">
                    {communityInteractions.map((item) => (
                        <SettingRow
                            key={item.key}
                            title={item.label}
                            description={item.desc}
                            icon={<AppIcon icon={item.icon} className="size-4.5" />}
                            iconClassName={`${item.iconClass} shadow-xs`}
                            className="hover:bg-surface-hover transition-colors shadow-xs"
                            control={
                                <Switch
                                    checked={notifications[item.key]}
                                    onCheckedChange={(val) =>
                                        onUpdateNotifications({ ...notifications, [item.key]: val })
                                    }
                                    aria-label={item.label}
                                />
                            }
                        />
                    ))}
                </div>
            </div>

            {/* Delivery Channels Group */}
            <div className="space-y-3">
                <SectionHeader
                    title={t('settings.notifications.deliverySection', { defaultValue: 'Kênh nhận thông báo' })}
                    subtitle={t('settings.notifications.deliverySectionDesc', { defaultValue: 'Lựa chọn các kênh bạn muốn Ludon gửi thông báo đến' })}
                />

                <div className="space-y-2">
                    <SettingRow
                        title={t('settings.notifications.emailChannel', { defaultValue: 'Thông báo qua Email' })}
                        description={t('settings.notifications.emailChannelDesc', { defaultValue: 'Nhận thư thông báo định kỳ vào hòm thư điện tử đã đăng ký' })}
                        icon={<Mail className="size-4.5" />}
                        iconClassName="bg-indigo-500/15 text-indigo-400 shadow-xs"
                        className="hover:bg-surface-hover transition-colors shadow-xs"
                        control={
                            <Switch
                                checked={notifications.email ?? true}
                                onCheckedChange={(val) =>
                                    onUpdateNotifications({ ...notifications, email: val })
                                }
                                aria-label={t('settings.notifications.emailChannel', { defaultValue: 'Thông báo qua Email' })}
                            />
                        }
                    />

                    <SettingRow
                        title={t('settings.notifications.pushChannel', { defaultValue: 'Thông báo đẩy trình duyệt' })}
                        description={t('settings.notifications.pushChannelDesc', { defaultValue: 'Hiển thị thông báo tức thì trên thiết bị khi có hoạt động mới' })}
                        icon={<Bell className="size-4.5" />}
                        iconClassName="bg-amber-500/15 text-amber-400 shadow-xs"
                        className="hover:bg-surface-hover transition-colors shadow-xs"
                        control={
                            <Switch
                                checked={notifications.push ?? true}
                                onCheckedChange={(val) =>
                                    onUpdateNotifications({ ...notifications, push: val })
                                }
                                aria-label={t('settings.notifications.pushChannel', { defaultValue: 'Thông báo đẩy trình duyệt' })}
                            />
                        }
                    />
                </div>
            </div>
        </div>
    );
}
