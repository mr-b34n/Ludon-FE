import type { UserBadgeDto } from "./credibility.types";

export interface AuthRegisterDto {
    email: string;
    password: string;
}

export interface AuthLoginDto {
    email: string;
    password: string;
}

export interface AuthForgotPasswordDto {
    email: string;
}

export interface AuthResetPasswordDto {
    token: string;
    newPassword: string;
}

export interface AuthResendVerificationDto {
    email: string;
}

export interface AuthGoogleLoginDto {
    idToken?: string;
    credential?: string;
    accessToken?: string;
}

export interface AuthLoginResponse {
    accessToken?: string;
    token?: string;
    user?: UserProfileDto;
    [key: string]: unknown;
}

export interface UserProfileDto {
    id: string;
    username: string;
    name: string;
    displayName?: string;
    avatarUrl?: string;
    avatar?: string;
    customAvatar?: string;
    coverUrl?: string;
    bio?: string | Record<string, unknown> | unknown[];
    gear?: Record<string, string>;
    rank?: string;
    dttBalance?: number;
    currentRank?: number;
    lifetimeDttEarned?: number | string;
    pinnedBadges?: UserBadgeDto[];
    status?: string;
    archived?: boolean;
    platformStatus?: number;
    isVerified?: boolean;
    isEmailVerified?: boolean;
    email?: string;
    role?: "admin" | "moderator" | "user";
    createdAt?: string;
    updatedAt?: string;
}

export interface CheckUsernameResponseDto {
    username: string;
    exists: boolean;
    available: boolean;
}

export interface UpdateProfileDto {
    username?: string;
    name?: string;
    bio?: string | Record<string, unknown> | unknown[] | null;
    avatarUrl?: string;
    coverUrl?: string;
    gear?: Record<string, string>;
    status?: string;
}

export interface UserSessionDto {
    id: string;
    user_id: string;
    userAgent?: string;
    ip_address?: string;
    token_hash?: string;
    token_version?: number;
    expires_at?: string;
    revoked_at?: string | null;
    created_at?: string;
    browser?: string;
    os?: string;
    device?: string;
    ip?: string;
    isCurrent?: boolean;
    isRevoked?: boolean;
    lastActive?: string;
}

export interface UserSessionsResponseDto {
    active?: UserSessionDto[];
    history?: UserSessionDto[];
}

export interface ChangePasswordDto {
    oldPassword: string;
    newPassword: string;
}

export interface ChangeEmailDto {
    newEmail: string;
    currentPassword: string;
}

export type FeedbackType = "bug" | "idea";
export type FeedbackStatus = "open" | "reviewed" | "resolved";

export interface CreateFeedbackDto {
    type: FeedbackType;
    title: string;
    description: string;
}

export interface FeedbackDto {
    id: string;
    userId?: string | null;
    type: FeedbackType;
    title: string;
    description: string;
    status: FeedbackStatus;
    adminNote?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface SystemAnnouncementDto {
    title: string;
    content: string;
    recipientId?: string;
    link?: string;
}

export type UserSettingsTheme = "system" | "light" | "dark";
export type UserSettingsLanguage = "vi" | "en";
export type UserSettingsProfileVisibility = "public" | "community" | "private";
export type UserSettingsFeedSorting = "hot" | "new" | "top";

export interface UserSettingsNotificationDto {
    email?: boolean;
    push?: boolean;
    comment?: boolean;
    reply?: boolean;
    like?: boolean;
    mention?: boolean;
    community?: boolean;
}

export interface UserSettingsPrivacyDto {
    profileVisibility?: UserSettingsProfileVisibility;
    onlineStatus?: boolean;
    allowMessages?: boolean;
    allowMentions?: boolean;
    showSteamProfileLink?: boolean;
}

export interface UserSettingsContentDto {
    showNsfw?: boolean;
    autoplayMedia?: boolean;
    defaultFeedSorting?: UserSettingsFeedSorting;
}

export interface UserSettingsDto {
    id?: string;
    userId?: string;
    theme?: UserSettingsTheme;
    language?: UserSettingsLanguage;
    notifications?: UserSettingsNotificationDto;
    privacy?: UserSettingsPrivacyDto;
    content?: UserSettingsContentDto;
    quickAccessSlugs?: string[];
    followedGameSlugs?: string[];
    createdAt?: string;
    updatedAt?: string;
}

export interface UpdateUserSettingsDto {
    theme?: UserSettingsTheme;
    language?: UserSettingsLanguage;
    notifications?: UserSettingsNotificationDto;
    privacy?: UserSettingsPrivacyDto;
    content?: UserSettingsContentDto;
    quickAccessSlugs?: string[];
    followedGameSlugs?: string[];
}

export type SteamCallbackErrorReason =
    | "missing_state"
    | "invalid_state"
    | "verification_failed"
    | "already_linked"
    | "user_already_linked"
    | "link_disabled"
    | "callback_failed";

export interface SteamInitLinkDto {
    redirectPath?: string;
}

export interface SteamInitLinkResponseDto {
    url: string;
    expiresInSeconds: number;
}

export interface SteamLinkedAccountDto {
    steamId: string;
    displayName: string | null;
    avatarUrl: string | null;
    profileUrl: string | null;
    linkedAt: string;
}

export interface SteamOwnedGameDto {
    appid: number;
    name: string;
    playtimeForever: number;
    playtimeHours?: number;
    playtime2Weeks: number | null;
    imgIconUrl?: string | null;
    iconUrl?: string | null;
    logoUrl?: string;
    achievements?: number | null;
    totalAchievements?: number | null;
}

export type SteamStatusResponseDto =
    | { linked: false }
    | {
          linked: true;
          account: SteamLinkedAccountDto;
          gameCount: number;
          isPrivateOrEmpty: boolean;
          games: SteamOwnedGameDto[];
      };

export interface PassportStatsDto {
    totalGames: number;
    totalHours: number;
    hours2Weeks: number;
    totalAchievementsUnlocked: number;
    totalAchievementsTracked: number;
    achievementCompletionPct: number | null;
    perfectGamesCount: number;
}

export interface PassportGameItemDto {
    appid: number;
    name: string;
    playtimeHours: number;
    playtime2WeeksHours: number | null;
    logoUrl: string;
    iconUrl: string | null;
    achievements: number | null;
    totalAchievements: number | null;
}

export interface PassportSteamIdentityDto {
    displayName: string | null;
    avatarUrl: string | null;
    profileUrl: string | null;
    linkedAt: string;
}

export interface ProfilePassportDto {
    userId: string;
    linked: boolean;
    isPrivateOrEmpty: boolean;
    steam: PassportSteamIdentityDto | null;
    stats: PassportStatsDto | null;
    recentlyPlayed: PassportGameItemDto[];
    topGames: PassportGameItemDto[];
    topAchievementGames: PassportGameItemDto[];
}
