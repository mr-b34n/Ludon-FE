import type { SearchParams } from "../types/social.types";

export const QUERY_KEYS = {
    // Auth & Users
    myProfile: ["profiles", "me"] as const,
    profileByUsername: (username: string) => ["profiles", "username", username] as const,
    profilePassport: (id: string) => ["profiles", "passport", id] as const,
    profilesList: (params?: Record<string, unknown>) => ["profiles", "list", params || {}] as const,
    checkUsername: (username: string) => ["profiles", "check-username", username] as const,
    userSessions: ["users", "sessions"] as const,
    usersList: ["users", "list"] as const,

    // Posts
    posts: (params?: Record<string, unknown>) => ["posts", params || {}] as const,
    postsTrending: (params?: Record<string, unknown>) => ["posts", "trending", params || {}] as const,
    postsTrendingTags: (params?: Record<string, unknown>) => ["posts", "tags", "trending", params || {}] as const,
    postsFeed: (params?: Record<string, unknown>) => ["posts", "feed", params || {}] as const,
    postById: (id: string) => ["posts", "detail", id] as const,

    // Communities
    communities: (params?: Record<string, unknown>) => ["communities", params || {}] as const,
    communityById: (id: string) => ["communities", "detail", id] as const,
    communitySearch: (params?: Record<string, unknown>) => ["communities", "search", params || {}] as const,
    communityMembers: (communityId: string, params?: Record<string, unknown>) => ["communities", communityId, "members", params || {}] as const,
    communityBannedMembers: (communityId: string, params?: Record<string, unknown>) => ["communities", communityId, "members", "banned", params || {}] as const,
    communityMutedMembers: (communityId: string, params?: Record<string, unknown>) => ["communities", communityId, "members", "muted", params || {}] as const,
    communityInvites: (communityId: string) => ["communities", communityId, "invites"] as const,
    communityMemberMe: (communityId: string) => ["communities", communityId, "members", "me"] as const,
    communityMembersSearch: (communityId: string, keyword: string, params?: Record<string, unknown>) =>
        ["communities", communityId, "members", "search", keyword, params || {}] as const,
    communityStats: (communityId: string) => ["communities", communityId, "stats"] as const,
    communityModerationLogs: (communityId: string, params?: Record<string, unknown>) =>
        ["communities", communityId, "members", "moderation-logs", params || {}] as const,

    // User Settings & Integrations
    userSettings: ["users", "me", "settings"] as const,
    steamStatus: ["users", "me", "steam"] as const,
    userSteamLibrary: (userId: string) => ["users", "steam-library", userId] as const,

    // Comments
    comments: (postId: string, params?: Record<string, unknown>) => ["comments", postId, params || {}] as const,
    commentReplies: (parentId: string) => ["comments", "replies", parentId] as const,

    // Reports
    reports: (params?: Record<string, unknown>) => ["reports", params || {}] as const,
    reportById: (id: string) => ["reports", "detail", id] as const,
    reportHistory: (id: string) => ["reports", id, "history"] as const,

    // Votes
    votesList: ["votes", "list"] as const,
    postVote: (postId: string | number) => ["votes", "post", String(postId)] as const,
    postVoteMe: (postId: string | number) => ["votes", "post", String(postId), "me"] as const,
    commentVote: (commentId: string | number) => ["votes", "comment", String(commentId)] as const,
    commentVoteMe: (commentId: string | number) => ["votes", "comment", String(commentId), "me"] as const,

    // Games
    games: (params?: Record<string, unknown>) => ["games", params || {}] as const,
    gameBySlug: (slug: string) => ["games", "slug", slug] as const,
    gameByAppid: (appid: number | string) => ["games", "appid", String(appid)] as const,
    steamSearch: (q: string) => ["games", "steam", "search", q] as const,
    externalGameData: (appid: number | string) => ["games", String(appid), "external"] as const,

    // Game Patch Notes
    gamePatchNotes: (appid: number | string, params?: Record<string, unknown>) => ["games", String(appid), "patch-notes", params || {}] as const,
    gamePatchNoteById: (appid: number | string, id: string) => ["games", String(appid), "patch-notes", "detail", id] as const,
    gamePatchNoteLatest: (appid: number | string) => ["games", String(appid), "patch-notes", "latest"] as const,

    // Guestbook
    guestbookComments: (profileId: string) => ["guestbook", profileId] as const,

    // Bookmarks
    bookmarks: (params?: Record<string, unknown>) => ["bookmarks", params || {}] as const,
    bookmarkCheck: (targetType: string, targetId: string) => ["bookmarks", "check", targetType, targetId] as const,

    // Library Games
    libraryGames: (userId: string) => ["library-games", userId] as const,
    myLibraryGames: ["library-games", "me"] as const,

    // Friendships
    friends: ["friendships", "friends"] as const,
    userFriends: (userId: string) => ["friendships", "friends", userId] as const,
    friendRequestsIncoming: ["friendships", "requests", "incoming"] as const,
    friendRequestsOutgoing: ["friendships", "requests", "outgoing"] as const,
    friendshipsBlocked: ["friendships", "blocked"] as const,
    friendshipStatus: (targetUserId: string) => ["friendships", "status", targetUserId] as const,

    // Notifications
    notifications: (params?: Record<string, unknown>) => ["notifications", params || {}] as const,
    notificationsUnreadCount: ["notifications", "unread-count"] as const,

    // Search
    search: (params: SearchParams) => ["search", params] as const,

    // Credibility & Badges
    credibilityRanks: ["credibility", "ranks"] as const,
    myCredibility: ["credibility", "me"] as const,
    userCredibility: (userId: string) => ["credibility", "users", userId] as const,
    myDttLedger: (params?: Record<string, unknown>) => ["credibility", "me", "ledger", params || {}] as const,
    badgeCatalog: ["badges", "catalog"] as const,
    userBadges: (userId: string) => ["badges", "users", userId] as const,
    brigadeIncidents: (params?: Record<string, unknown>) =>
        ["credibility", "moderation", "brigade-incidents", params || {}] as const,
};
