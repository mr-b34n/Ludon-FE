import { type AppIconComponent as IconDefinition } from "@/shared/components/ui/Icon";
import type { UserBadgeDto } from "@/shared/api/types/credibility.types";

export type ProfileStatus = "online" | "in-game" | "offline";
export type ProfileTab = "overview" | "games" | "posts" | "communities" | "achievements" | "friends" | "bookmarks" | "guestbook";

export interface Badge {
    id: string;
    title: string;
    desc: string;
    icon: IconDefinition;
    color: string;
    badgeText: string;
    earnedDate?: string;
    category?: string;
    rarity?: string;
    unlocked?: boolean;
    badgeKind?: "auto" | "manual";
    dttBonus?: number;
}

export type GearGroupId = "core" | "peripherals" | "other";

export interface GearCategory {
    value: string;
    label: string;
    icon: IconDefinition;
    color: string;
    group?: GearGroupId;
}

export interface LibraryGame {
    id?: string | number;
    gameAppid?: string | null;
    slug?: string | null;
    name: string;
    logo: string;
    coverUrl?: string;
    banner?: string;
    iconUrl?: string;
    hours: number;
    lastPlayed: string;
    achievements: number | { current: number; total: number };
    totalAchievements: number;
    completion?: number;
    difficulty?: string;
    keyStat: string;
    rank: string;
    mvpCount: string;
    kdRatio: string;
    tagColor: string;
    skills?: { name: string; stars: number }[];
    ratingScore?: string;
    isFeatured?: boolean;
    isSteamLive?: boolean;
}

export interface FriendEntry {
    id?: string;
    userId?: string;
    friendshipId?: string;
    name: string;
    handle?: string;
    avatar?: string;
    game: string | null;
    logo: string | null;
    status: ProfileStatus | "offline";
    isFriend: boolean;
}

export interface FriendRequest {
    id: string;
    userId?: string;
    requesterId?: string;
    addresseeId?: string;
    name: string;
    username?: string;
    handle?: string;
    avatar?: string;
    game: string | null;
    logo: string | null;
    time: string;
}

export interface GuestbookComment {
    id: string;
    author: string;
    avatar: string;
    date: string;
    content: string;
    likes: number;
    isLiked: boolean;
    authorId?: string;
    canDelete?: boolean;
}

export interface ProfileIdentity {
    name: string;
    username: string;
    handle?: string;
    bio: string;
    status: ProfileStatus;
    rank?: string | null;
    dttBalance?: number;
    currentRank?: number;
    lifetimeDttEarned?: number;
    pinnedBadges?: UserBadgeDto[];
    avatarUrl?: string;
    coverUrl?: string;
    createdAt?: string;
    level?: number;
    currentXp?: number;
    maxXp?: number;
    titles?: string[];
    mainRoles?: string[];
    playstyles?: string[];
    usuallyPlays?: string[];
    accentColor?: string; // e.g. "from-cyan-500 to-blue-600"
    isBanned?: boolean;
    banReason?: string;
    archived?: boolean;
}

export interface CommunityReputation {
    id: string;
    name: string;
    icon: string;
    tier: "Elite" | "Veteran" | "Regular" | "Member";
    color: string;
    postCount: number;
    upvotesCount: number;
}

export interface RecentActivityItem {
    id: string;
    type: "played" | "post" | "achievement" | "reply";
    title: string;
    subtitle?: string;
    timeAgo: string;
    upvotes?: number;
    icon?: string;
}
