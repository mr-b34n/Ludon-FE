import { useState } from 'react';
import {
    Globe,
    Users,
    Lock,
    Eye,
    CheckCircle as CheckCircle2,
    UserMinus as UserX,
    UserCheck,
    Chat as MessageSquare,
    At as AtSign,
} from '@phosphor-icons/react';
import { useTranslation } from '@/shared/hooks/useTranslate';
import {
    Switch,
    Button,
    UserAvatar,
    SectionHeader,
    SettingRow,
    Spinner,
    EmptyState,
    Badge,
} from '@/shared/components/ui';
import { cn } from '@/shared/utils/cn';
import type { BlockedUser } from '../../types';

interface PrivacySettings {
    profileVisibility: "public" | "friends" | "private";
    onlineStatus: boolean;
    allowMessages?: boolean;
    allowMentions?: boolean;
}

interface PrivacySettingsTabProps {
    privacy: PrivacySettings;
    onUpdatePrivacy: (privacy: PrivacySettings) => void;
    blockedUsers: BlockedUser[];
    unblockingUserId?: string | null;
    onUnblockUser: (userId: string) => void;
}

export function PrivacySettingsTab({
    privacy,
    onUpdatePrivacy,
    blockedUsers,
    unblockingUserId,
    onUnblockUser,
}: PrivacySettingsTabProps) {
    const { t } = useTranslation();
    const [confirmingUnblockId, setConfirmingUnblockId] = useState<string | null>(null);

    const visibilityOptions = [
        {
            id: 'public' as const,
            title: t('settings.privacy.optionPublic', { defaultValue: 'Công khai' }),
            desc: t('settings.privacy.optionPublicDesc', { defaultValue: 'Mọi thành viên trên Ludon đều có thể xem trang hồ sơ của bạn.' }),
            icon: Globe,
            iconClass: 'bg-primary/15 text-primary',
        },
        {
            id: 'friends' as const,
            title: t('settings.privacy.optionFriends', { defaultValue: 'Chỉ bạn bè' }),
            desc: t('settings.privacy.optionFriendsDesc', { defaultValue: 'Chỉ những thành viên trong danh sách bạn bè mới có thể xem chi tiết.' }),
            icon: Users,
            iconClass: 'bg-purple-500/15 text-purple-400',
        },
        {
            id: 'private' as const,
            title: t('settings.privacy.optionPrivate', { defaultValue: 'Riêng tư' }),
            desc: t('settings.privacy.optionPrivateDesc', { defaultValue: 'Ẩn hoàn toàn thông tin hồ sơ của bạn khỏi mọi người dùng khác.' }),
            icon: Lock,
            iconClass: 'bg-amber-500/15 text-amber-400',
        },
    ];

    return (
        <div className="space-y-8 animate-tab-enter">
            {/* Profile Visibility Cards */}
            <div className="space-y-3.5">
                <SectionHeader
                    title={t('settings.privacy.profileVisibility', { defaultValue: 'Quyền xem Hồ sơ cá nhân' })}
                    subtitle={t('settings.privacy.profileVisibilityDesc', { defaultValue: 'Ai có quyền truy cập trang thông tin cá nhân của bạn' })}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {visibilityOptions.map((opt) => {
                        const isSelected = privacy.profileVisibility === opt.id;
                        const Icon = opt.icon;

                        return (
                            <button
                                key={opt.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => {
                                    if (!isSelected) {
                                        onUpdatePrivacy({
                                            ...privacy,
                                            profileVisibility: opt.id,
                                        });
                                    }
                                }}
                                className={cn(
                                    "p-4 rounded-2xl text-left transition-all duration-200 cursor-pointer flex flex-col justify-between gap-3.5 relative select-none group",
                                    isSelected
                                        ? "bg-surface-inner ring-2 ring-primary text-text shadow-lg shadow-primary/10"
                                        : "bg-surface-inner/80 hover:bg-surface-hover text-text-muted hover:text-text shadow-sm"
                                )}
                            >
                                <div className="flex items-center justify-between">
                                    <div className={cn("size-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs", opt.iconClass)}>
                                        <Icon className="size-4.5" />
                                    </div>
                                    {isSelected && (
                                        <CheckCircle2 className="size-5 text-primary shrink-0" />
                                    )}
                                </div>

                                <div className="space-y-1">
                                    <div className={cn("text-xs font-bold", isSelected ? "text-text" : "text-text-muted group-hover:text-text")}>
                                        {opt.title}
                                    </div>
                                    <p className="text-[11px] text-text-muted leading-relaxed">
                                        {opt.desc}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Online Status Toggle */}
            <SettingRow
                title={
                    <span className="inline-flex items-center gap-2.5 flex-wrap">
                        <span>{t('settings.privacy.onlineStatus', { defaultValue: 'Cho phép hiển thị trạng thái hoạt động' })}</span>
                        <Badge
                            variant={privacy.onlineStatus ? 'success' : 'neutral'}
                            size="xs"
                            dot
                        >
                            {privacy.onlineStatus
                                ? t('settings.privacy.statusEnabled', { defaultValue: 'Đang bật' })
                                : t('settings.privacy.statusDisabled', { defaultValue: 'Đã tắt' })}
                        </Badge>
                    </span>
                }
                description={t('settings.privacy.onlineStatusDesc', { defaultValue: 'Cho phép người dùng khác nhìn thấy bạn đang hoạt động trên hệ thống' })}
                icon={<Eye className="size-4.5" />}
                iconClassName="bg-primary/15 text-primary shadow-xs"
                className="bg-surface-inner shadow-sm"
                control={
                    <Switch
                        checked={privacy.onlineStatus}
                        onCheckedChange={(checked) =>
                            onUpdatePrivacy({ ...privacy, onlineStatus: checked })
                        }
                        aria-label={t('settings.privacy.onlineStatus', { defaultValue: 'Cho phép hiển thị trạng thái hoạt động' })}
                    />
                }
            />

            {/* Direct Messages & Mentions Permissions */}
            <div className="space-y-3.5">
                <SettingRow
                    title={t('settings.privacy.allowMessages', { defaultValue: 'Cho phép nhận tin nhắn trực tiếp' })}
                    description={t('settings.privacy.allowMessagesDesc', { defaultValue: 'Cho phép các thành viên khác gửi tin nhắn riêng cho bạn' })}
                    icon={<MessageSquare className="size-4.5" />}
                    iconClassName="bg-purple-500/15 text-purple-400 shadow-xs"
                    className="bg-surface-inner shadow-sm"
                    control={
                        <Switch
                            checked={privacy.allowMessages ?? true}
                            onCheckedChange={(checked) =>
                                onUpdatePrivacy({ ...privacy, allowMessages: checked })
                            }
                            aria-label={t('settings.privacy.allowMessages', { defaultValue: 'Cho phép nhận tin nhắn trực tiếp' })}
                        />
                    }
                />

                <SettingRow
                    title={t('settings.privacy.allowMentions', { defaultValue: 'Cho phép nhắc tên (@Mentions)' })}
                    description={t('settings.privacy.allowMentionsDesc', { defaultValue: 'Cho phép người khác gắn thẻ tài khoản của bạn trong bài viết và thảo luận' })}
                    icon={<AtSign weight="bold" className="size-4.5" />}
                    iconClassName="bg-cyan-500/15 text-cyan-400 shadow-xs"
                    className="bg-surface-inner shadow-sm"
                    control={
                        <Switch
                            checked={privacy.allowMentions ?? true}
                            onCheckedChange={(checked) =>
                                onUpdatePrivacy({ ...privacy, allowMentions: checked })
                            }
                            aria-label={t('settings.privacy.allowMentions', { defaultValue: 'Cho phép nhắc tên (@Mentions)' })}
                        />
                    }
                />
            </div>

            {/* Blocked Users Section - Seamlessly integrated at the footer of Privacy */}
            <div className="p-5 sm:p-6 rounded-2xl bg-surface-inner space-y-4 shadow-sm">
                <SectionHeader
                    icon={<UserX className="size-4 text-primary" />}
                    title={t('settings.blocked.title', { defaultValue: 'Danh sách người dùng đã chặn' })}
                    action={
                        blockedUsers.length > 0 ? (
                            <Badge variant="neutral" size="xs">
                                {blockedUsers.length}
                            </Badge>
                        ) : undefined
                    }
                />

                {blockedUsers.length === 0 ? (
                    <EmptyState
                        variant="plain"
                        className="py-8 rounded-xl bg-surface/40"
                        icon={<UserX className="size-5" />}
                        iconClassName="w-10 h-10 rounded-xl bg-surface text-text-muted"
                        title={t('settings.blocked.empty', { defaultValue: 'Bạn chưa chặn bất kỳ người dùng nào.' })}
                    />
                ) : (
                    <div className="space-y-2.5">
                        {blockedUsers.map((user) => (
                            <div
                                key={user.id}
                                className="p-3.5 rounded-xl bg-surface hover:bg-surface-hover flex items-center justify-between gap-3 shadow-xs transition-colors"
                            >
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <UserAvatar
                                        src={user.avatar}
                                        name={user.name || user.username}
                                        className="size-10 shadow-xs"
                                        textClassName="text-sm"
                                    />
                                    <div className="min-w-0">
                                        <div className="font-bold text-xs text-text truncate">
                                            {user.name} <span className="text-text-muted font-normal">(@{user.username})</span>
                                        </div>
                                        {user.reason && (
                                            <div className="text-[11px] text-text-muted truncate mt-0.5">
                                                {user.reason}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {confirmingUnblockId === user.id ? (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="xs"
                                            disabled={unblockingUserId === user.id}
                                            onClick={() => setConfirmingUnblockId(null)}
                                            className="bg-surface-inner hover:bg-surface-hover text-text-muted font-semibold"
                                        >
                                            {t('common.cancel', { defaultValue: 'Hủy' })}
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="secondary"
                                            size="xs"
                                            disabled={unblockingUserId === user.id}
                                            onClick={() => {
                                                setConfirmingUnblockId(null);
                                                onUnblockUser(user.id);
                                            }}
                                            className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold transition-colors"
                                        >
                                            {unblockingUserId === user.id ? (
                                                <Spinner size={14} />
                                            ) : (
                                                <UserCheck className="size-3.5" />
                                            )}
                                            <span>{t('common.confirm', { defaultValue: 'Xác nhận' })}</span>
                                        </Button>
                                    </div>
                                ) : (
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="xs"
                                        disabled={Boolean(unblockingUserId)}
                                        onClick={() => setConfirmingUnblockId(user.id)}
                                        className="bg-surface-inner hover:bg-emerald-500 hover:text-slate-950 text-emerald-400 font-bold transition-colors shrink-0"
                                    >
                                        {unblockingUserId === user.id ? (
                                            <Spinner size={14} />
                                        ) : (
                                            <UserCheck className="size-3.5" />
                                        )}
                                        <span>{t('settings.blocked.unblock', { defaultValue: 'Bỏ chặn' })}</span>
                                    </Button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
