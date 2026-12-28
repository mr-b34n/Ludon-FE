import { DEFAULT_GAME_LOGO, DEFAULT_BG } from "@/shared/constants/images";
import { translate } from "@/shared/hooks/useTranslate";
import type { UserProfileDto } from "./auth.types";
import type { CommunityDto } from "./community.types";
import type { GameDto, GamePatchNoteDto, UnifiedGameDetailDto } from "./game.types";
import type { PostDto } from "./post.types";

function formatShortCalendarDate(raw: unknown): string | null {
    if (raw === undefined || raw === null || raw === "") return null;
    const parsed = new Date(raw as string | number | Date);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });
}

/**
 * Adapter Mappers: Safely convert backend DTOs into frontend UI models
 * handling all optional / missing fields gracefully without runtime errors.
 */
export function mapPostDtoToPostData(rawInput: PostDto, authorName = "Gamer", authorAvatar = "") {
    const dto = (rawInput && typeof rawInput === "object" && "data" in rawInput && (rawInput as { data?: PostDto }).data)
        ? (rawInput as { data: PostDto }).data
        : rawInput;
    const rawAuthor = (dto as { author?: unknown }).author;
    const userObj = (dto.user ||
        (typeof rawAuthor === "object" && rawAuthor !== null ? rawAuthor : null) ||
        (dto as { authorInfo?: unknown }).authorInfo) as {
        id?: string;
        username?: string;
        name?: string;
        displayName?: string;
        avatar?: string;
        avatarUrl?: string;
        avatar_url?: string;
        handle?: string;
        currentRank?: number;
        dttBalance?: number;
    } | null;

    const resolvedName = userObj?.name || userObj?.displayName || userObj?.username || (typeof rawAuthor === "string" ? rawAuthor : authorName) || "Gamer";
    const resolvedUsername = userObj?.username || userObj?.handle || (dto as { username?: string }).username;
    const resolvedAvatar = userObj?.avatar || userObj?.avatarUrl || userObj?.avatar_url || authorAvatar || "";

    const upvotes = dto.upvotes ?? dto.likes ?? 0;
    const downvotes = dto.downvotes ?? 0;
    const score = dto.score ?? (upvotes - downvotes);
    const normalizedTags = (dto.tags || []).map((tag) => String(tag).toLowerCase());
    const isSpoiler = normalizedTags.includes("spoiler");
    const isNsfw = normalizedTags.includes("nsfw");

    // Basic Community Information from updated backend response
    const resolvedCommunity = dto.community ? {
        id: dto.community.id,
        name: dto.community.name,
        logo: dto.community.logo,
        backdrop: dto.community.backdrop,
    } : undefined;

    return {
        id: dto.id,
        type: dto.type ?? "standard",
        author: {
            id: userObj?.id || dto.authorId,
            name: resolvedName,
            username: resolvedUsername,
            avatar: resolvedAvatar,
            avatarUrl: resolvedAvatar,
            ...(typeof userObj?.currentRank === "number" ? { currentRank: userObj.currentRank } : {}),
            ...(typeof userObj?.dttBalance === "number" ? { dttBalance: userObj.dttBalance } : {}),
        },
        authorAvatar: resolvedAvatar,
        title: dto.title || "",
        content: dto.content || "",
        linkUrl: dto.linkUrl ?? null,
        poll: dto.poll ?? null,
        images: dto.images || [],
        tags: dto.tags || [],
        gameTag: dto.gameTag,
        communityId: dto.community?.id || dto.communityId,
        communityName: dto.community?.name || dto.gameTag,
        community: resolvedCommunity,
        likes: upvotes,
        upvotes: upvotes,
        downvotes: downvotes,
        score: score,
        comments: dto.commentsCount ?? 0,
        commentsCount: dto.commentsCount ?? 0,
        pinned: dto.pinned ?? false,
        locked: dto.locked ?? false,
        allowComments: dto.locked ? false : (dto.allowComments ?? true),
        isSpoiler,
        isNsfw,
        isShielded: Boolean(dto.isShielded ?? dto.user?.isShielded),
        currentUserVoteType: typeof dto.currentUserVoteType === "number" ? dto.currentUserVoteType : 0,
        timeAgo: formatShortCalendarDate(dto.createdAt) ?? translate("time.justNow"),
        timestamp: dto.createdAt ? new Date(dto.createdAt).getTime() : Date.now(),
        createdAt: dto.createdAt,
        isBookmarked: typeof dto.isBookmarked === "boolean" ? dto.isBookmarked : undefined,
        privacy: "public" as const,
    };
}

export const mapPostDtoToPost = mapPostDtoToPostData;

export function mapCommunityDtoToCommunityData(dto: CommunityDto) {
    const raw = dto as unknown as Record<string, unknown>;
    const resolvedBackdrop = dto.backdrop || (raw.bannerUrl as string) || (raw.coverUrl as string) || (raw.banner as string) || (raw.headerImg as string) || (raw.header as string) || DEFAULT_BG;
    // Fallback avatar/logo to header image / backdrop if logo/avatar is not specified
    const resolvedLogo = dto.logo || (raw.avatarUrl as string) || (raw.avatar as string) || (raw.icon as string) || (raw.logoUrl as string) || (raw.headerImg as string) || (raw.header as string) || resolvedBackdrop || DEFAULT_GAME_LOGO;
    const resolvedMembers = dto.membersCount ?? dto.members ?? 0;

    const resolvedGameSlug = dto.gameSlug || (raw.gameSlug as string) || (typeof dto.game === "object" ? dto.game?.slug : undefined);
    const resolvedGameName = dto.gameName || (raw.gameName as string) || (typeof dto.game === "object" ? dto.game?.name : typeof dto.game === "string" ? dto.game : undefined);
    const resolvedGameId = dto.gameId || (raw.gameId as string) || (typeof dto.game === "object" ? String(dto.game?.id || "") : undefined);

    return {
        id: dto.id,
        name: dto.name || translate("common.community"),
        slug: dto.slug || (raw.slug as string),
        logo: resolvedLogo,
        avatarUrl: resolvedLogo,
        backdrop: resolvedBackdrop,
        bannerUrl: resolvedBackdrop,
        category: dto.category || "",
        description: dto.description || "",
        members: resolvedMembers,
        membersCount: resolvedMembers,
        onlineNow: dto.onlineNow ?? 0,
        tags: dto.tags || [],
        privacy: dto.privacy || (raw.privacy as string | undefined),
        rules: dto.rules ?? (raw.rules as CommunityDto["rules"]),
        isLocked: Boolean(dto.isLocked ?? raw.isLocked ?? false),
        announcement: dto.announcement ?? (raw.announcement as string | undefined),
        joined: dto.joined === true || dto.isJoined === true,
        featured: dto.featured ?? false,
        myRole: dto.myRole ?? (raw.myRole as string | null | undefined),
        status: (dto as { status?: string }).status ?? (raw.status as string | undefined),
        game: dto.game,
        gameSlug: resolvedGameSlug,
        gameName: resolvedGameName,
        gameId: resolvedGameId,
    };
}

function isNonSteamGame(appidNum?: number, platform?: unknown): boolean {
    if (typeof platform === "string" && platform.toLowerCase() !== "steam") {
        return true;
    }
    if (appidNum !== undefined && (appidNum === 999901 || appidNum >= 900000000)) {
        return true;
    }
    return false;
}

export function mapGameDtoToGameData(dto: GameDto | UnifiedGameDetailDto | Record<string, unknown>) {
    const raw = dto as Record<string, unknown>;
    const appidNum = typeof raw.appid === "number" ? raw.appid : (typeof raw.appid === "string" && !isNaN(Number(raw.appid)) ? parseInt(raw.appid, 10) : undefined);
    const hasSteamCdn = Boolean(appidNum && !isNonSteamGame(appidNum, raw.platform));

    // Resolve slug: prefer canonical DB/platform slug, else numeric appid for unsaved Steam results
    const platformObj = (raw.platform && typeof raw.platform === "object" ? raw.platform : {}) as Record<string, unknown>;
    const slug =
        (raw.slug as string) ||
        (platformObj.slug as string) ||
        (appidNum ? String(appidNum) : raw.name ? String(raw.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") : "game");

    // Images
    const backgroundImage = (raw.background as string) || (raw.backgroundRaw as string) || undefined;
    const headerImage =
        (raw.headerImage as string) ||
        (hasSteamCdn ? `https://cdn.akamai.steamstatic.com/steam/apps/${appidNum}/header.jpg` : undefined);
    const capsuleImage = (raw.capsuleImage as string) || undefined;
    
    // For hero background, prefer background artwork, then headerImage
    const resolvedBanner = backgroundImage || headerImage || (raw.bannerUrl as string) || DEFAULT_BG;
    // For cover artwork, prefer capsuleImage, then headerImage
    const resolvedCover = capsuleImage || headerImage || DEFAULT_GAME_LOGO;

    // Resolve developers & publishers
    const developers = Array.isArray(raw.developers) && raw.developers.length > 0
        ? (raw.developers as string[])
        : raw.developer ? [String(raw.developer)] : [];
    const developer = developers.length > 0
        ? developers.join(", ")
        : (raw.developer as string) || undefined;

    const publishers = Array.isArray(raw.publishers) && raw.publishers.length > 0
        ? (raw.publishers as string[])
        : raw.publisher ? [String(raw.publisher)] : [];
    const publisher = publishers.length > 0
        ? publishers.join(", ")
        : (raw.publisher as string) || undefined;

    // Resolve release date (ensure correct release date for franchise upgrades e.g. CS2 released in 2023 vs CS:GO in 2012)
    let releaseDate: string | undefined = undefined;
    let releaseDateComingSoon = false;
    if (appidNum === 730 && String(raw.name || "").toLowerCase().includes("counter-strike 2")) {
        releaseDate = translate("common.cs2ReleaseDate");
    } else if (typeof raw.releaseDate === "string") {
        releaseDate = raw.releaseDate;
    } else if (raw.releaseDate && typeof raw.releaseDate === "object") {
        const rd = raw.releaseDate as { date?: string; comingSoon?: boolean };
        if (rd.date) releaseDate = rd.date;
        if (typeof rd.comingSoon === "boolean") releaseDateComingSoon = rd.comingSoon;
    }

    // Resolve platforms
    let platforms: string[] | undefined = undefined;
    if (Array.isArray(raw.platforms)) {
        platforms = raw.platforms as string[];
    } else if (raw.platforms && typeof raw.platforms === "object") {
        const pObj = raw.platforms as { windows?: boolean; mac?: boolean; linux?: boolean };
        const list: string[] = [];
        if (pObj.windows) list.push("Windows");
        if (pObj.mac) list.push("macOS");
        if (pObj.linux) list.push("Linux");
        if (list.length > 0) platforms = list;
    }

    // Resolve genres
    let genre: string[] = [];
    if (Array.isArray(raw.genres) && raw.genres.length > 0) {
        genre = raw.genres.map(g => typeof g === "object" && g !== null && "description" in g ? (g as { description: string }).description : String(g));
    } else if (Array.isArray(raw.genre) && raw.genre.length > 0) {
        genre = raw.genre as string[];
    } else if (typeof raw.genre === "string") {
        genre = [raw.genre];
    }

    // Resolve categories (Steam features)
    let categories: import("@/features/game/types").GameCategoryItem[] = [];
    if (Array.isArray(raw.categories) && raw.categories.length > 0) {
        categories = raw.categories.map((c, idx) => {
            if (typeof c === "object" && c !== null && "description" in c) {
                return {
                    id: (c as { id?: number | string }).id ?? idx,
                    description: String((c as { description?: unknown }).description || ""),
                };
            }
            return { id: idx, description: String(c) };
        }).filter(c => c.description.trim().length > 0);
    }
    const features: string[] = categories.map(c => c.description);

    // Resolve screenshots and screenshot items
    const screenshots: string[] = [];
    const screenshotItems: import("@/features/game/types").GameScreenshotItem[] = [];
    if (Array.isArray(raw.screenshots) && raw.screenshots.length > 0) {
        raw.screenshots.forEach((s, idx) => {
            if (typeof s === "string") {
                screenshots.push(s);
                screenshotItems.push({ id: idx, thumbnail: s, full: s });
            } else if (typeof s === "object" && s !== null) {
                const sObj = s as { id?: number | string; full?: string; thumbnail?: string; path_full?: string; path_thumbnail?: string };
                const fullUrl = sObj.full || sObj.path_full || sObj.thumbnail || sObj.path_thumbnail || "";
                const thumbUrl = sObj.thumbnail || sObj.path_thumbnail || fullUrl;
                if (fullUrl) {
                    screenshots.push(fullUrl);
                    screenshotItems.push({
                        id: sObj.id ?? idx,
                        thumbnail: thumbUrl,
                        full: fullUrl,
                    });
                }
            }
        });
    }

    // Steam recommendations count (accurate Steam metric, NOT player count or review count)
    const recommendationsObj = raw.recommendations as { total?: number } | undefined;
    const recommendationsCount = typeof raw.recommendationsCount === "number"
        ? raw.recommendationsCount
        : recommendationsObj?.total;

    // Metacritic score & url
    const metacriticObj = raw.metacritic as { score?: number; url?: string } | undefined;
    const metacriticScore = typeof raw.metacriticScore === "number"
        ? raw.metacriticScore
        : metacriticObj?.score;
    const metacriticUrl = typeof raw.metacriticUrl === "string"
        ? raw.metacriticUrl
        : metacriticObj?.url;

    // Steam achievements count
    const achievementsObj = raw.achievements as { total?: number } | undefined;
    const achievementsCount = typeof raw.achievementsCount === "number"
        ? raw.achievementsCount
        : achievementsObj?.total;

    const gameType = (raw.type as string) || "game";
    const shortDescription = (raw.shortDescription as string) || (raw.description as string) || "";
    const aboutTheGame = (raw.aboutTheGame as string) || shortDescription;
    const rawComm = (platformObj.community || raw.community) as
        | { id?: string; name?: string; logo?: string | null; backdrop?: string | null }
        | undefined
        | null;
    const community = rawComm && rawComm.id
        ? {
              id: String(rawComm.id),
              name: String(rawComm.name || ""),
              logo: rawComm.logo ?? null,
              backdrop: rawComm.backdrop ?? null,
          }
        : undefined;
    const communityId = (raw.communityId as string) || (platformObj.communityId as string) || community?.id || undefined;
    const steamAvailable = raw.steamAvailable === false
        ? false
        : Boolean(raw.steamAvailable === true || hasSteamCdn);

    return {
        slug,
        appid: appidNum,
        id: String(raw.id || raw.appid || slug),
        name: (raw.name as string) || "Game",
        tag: (raw.tag as string) || (raw.name as string) || "Game",
        type: gameType,
        communityId,
        community,
        steamUrl: (raw.steamUrl as string) || (hasSteamCdn ? `https://store.steampowered.com/app/${appidNum}` : undefined),
        steamAvailable,
        developer,
        developers,
        publisher,
        publishers,
        releaseDate,
        releaseDateComingSoon,
        platforms,
        genre,
        genres: genre,
        categories,
        features,
        recommendationsCount,
        metacriticScore,
        metacriticUrl,
        achievementsCount,
        headerImage,
        capsuleImage,
        backgroundImage,
        background: (raw.background as string) || undefined,
        backgroundRaw: (raw.backgroundRaw as string) || undefined,
        logoUrl: resolvedCover,
        bannerUrl: resolvedBanner,
        capsuleUrl: resolvedCover,
        shortDescription,
        description: shortDescription,
        descriptionVi: (raw.descriptionVi as string) || undefined,
        aboutTheGame,
        screenshots,
        screenshotItems,
        isFree: Boolean(raw.isFree),
        patchNotes: Array.isArray(raw.patchNotes) ? (raw.patchNotes as import("@/features/game/types").GamePatchNote[]) : [],
        systemReqs: (raw.systemReqs as import("@/features/game/types").GameSystemReqs) || undefined,
    };
}

export function mapGamePatchNoteDtoToGamePatchNote(dto: GamePatchNoteDto | Record<string, unknown>): import("@/features/game/types").GamePatchNote {
    const raw = dto as Record<string, unknown>;
    let date = translate("common.recently");
    if (raw.createdAt) {
        const formatted = formatShortCalendarDate(raw.createdAt);
        date = formatted ?? String(raw.createdAt);
    } else if (raw.date) {
        const formatted = formatShortCalendarDate(raw.date);
        date = formatted ?? String(raw.date);
    }

    const rawVersion = typeof raw.version === "string" ? raw.version.trim().replace(/^v+/i, "") : "";
    const rawPostId = raw.postId;
    const postId =
        typeof rawPostId === "number" || (typeof rawPostId === "string" && rawPostId.trim().length > 0)
            ? rawPostId
            : undefined;

    return {
        id: String(raw.id || `patch-${Date.now()}`),
        version: rawVersion || "1.0.0",
        title: (raw.title as string) || (raw.titleVi as string) || translate("common.update"),
        titleVi: (raw.titleVi as string) || undefined,
        summary: (raw.summary as string) || (raw.summaryVi as string) || "",
        summaryVi: (raw.summaryVi as string) || undefined,
        type: ((raw.type as string)?.toLowerCase() as import("@/features/game/types").GamePatchNote["type"]) || "patch",
        postId,
        date,
    };
}

export function mapUserProfileDtoToSearchUser(dto: UserProfileDto | Record<string, unknown>) {
    const raw = dto as Record<string, unknown>;
    const id = String(raw.id || raw.userId || "");
    const rawUsername = typeof raw.username === "string" ? raw.username.trim() : "";
    const formattedUsername = rawUsername
        ? rawUsername.startsWith("@")
            ? rawUsername
            : `@${rawUsername}`
        : "";
    const bioText = typeof raw.bio === "string" ? raw.bio : "";
    const resolvedAvatar = (raw.avatarUrl as string) || (raw.avatar as string) || "";
    const status = (raw.status === "in-game" ? "in-game" : raw.status === "online" ? "online" : "offline") as "online" | "in-game" | "offline";
    const isOnline = Boolean(raw.isOnline ?? (status === "online" || status === "in-game"));
    return {
        id,
        name: (raw.name as string) || (raw.displayName as string) || rawUsername || "Gamer",
        username: formattedUsername,
        avatar: resolvedAvatar,
        avatarUrl: resolvedAvatar,
        bio: bioText,
        status,
        isOnline,
        game: (raw.game as string) || (raw.currentGame as string) || null,
        favoriteGame: (raw.favoriteGame as string) || (raw.game as string) || null,
        isFriend: Boolean(raw.isFriend || raw.friendStatus === "accepted"),
        isPending: Boolean(raw.isPending || raw.friendStatus === "pending"),
        friendshipId: typeof raw.friendshipId === "string" ? raw.friendshipId : undefined,
        badge: (raw.badge as string) || undefined,
    };
}
