/**
 * Domain-split TanStack Query hooks barrel (100% backward compatible).
 */
export { QUERY_KEYS } from "./queries/queryKeys";
export * from "./queries/post.queries";
export * from "./queries/profile.queries";
export * from "./queries/community.queries";
export * from "./queries/game.queries";
export * from "./queries/social.queries";
export * from "./queries/platform.queries";
export * from "./queries/steam.queries";
export * from "./queries/credibility.queries";

// Re-export API modules for existing consumers importing them from useQueries
export {
    authApi,
    usersApi,
    profilesApi,
    steamApi,
} from "./endpoints/auth.api";
export {
    communitiesApi,
    communityMembersApi,
} from "./endpoints/community.api";
export {
    postsApi,
    commentsApi,
    reportsApi,
    votesApi,
} from "./endpoints/post.api";
export {
    gamesApi,
    gamePatchNotesApi,
    libraryGamesApi,
} from "./endpoints/game.api";
export {
    guestbookCommentsApi,
    bookmarksApi,
    friendshipsApi,
} from "./endpoints/social.api";
export {
    searchApi,
    notificationsApi,
} from "./endpoints/platform.api";
export {
    credibilityApi,
    badgesApi,
    getBrigadeIncidents,
    resolveBrigadeIncident,
    grantBadgeAdmin,
    revokeBadgeAdmin,
} from "./endpoints/credibility.api";
