import { apiRequest } from "../client";
import { sanitizePaginationParams } from "../extractors";
import type { CreateGameDto, CreateGamePatchNoteDto, CreateLibraryGameDto, ExternalGameDataDto, GameDto, GamePatchNoteDto, GetGamePatchNotesParams, GetGamesParams, LibraryGameDto, SteamSearchResultDto, SteamSyncResponse, UnifiedGameDetailDto, UpdateGameDto, UpdateGamePatchNoteDto, UpdateLibraryGameDto } from "../types/game.types";

// =========================================================================
// 10. GAMES SERVICES (/games/*)
// =========================================================================
export const gamesApi = {
    create: (data: CreateGameDto) =>
        apiRequest<GameDto>("/games", { method: "POST", body: data }),

    getAll: (params?: GetGamesParams) =>
        apiRequest<
            | GameDto[]
            | { data: GameDto[]; total?: number; page?: number; limit?: number }
            | { items: GameDto[]; total?: number }
        >("/games", { method: "GET", params: sanitizePaginationParams(params, 50) }),

    getFeatured: () =>
        apiRequest<GameDto[]>("/games/featured", { method: "GET" }),

    getPopular: () =>
        apiRequest<GameDto[]>("/games/popular", { method: "GET" }),

    getRecent: () =>
        apiRequest<GameDto[]>("/games/recent", { method: "GET" }),

    syncSteam: (appid: number | string) =>
        apiRequest<SteamSyncResponse>(`/games/${encodeURIComponent(String(appid))}/external/refresh`, { method: "POST" }),

    search: (q: string, page = 1, limit = 20) =>
        apiRequest<{ data: (GameDto | SteamSearchResultDto)[]; total: number; page: number; limit: number }>("/games/search", { method: "GET", params: { q, page, limit } }),

    searchSteam: (q: string) =>
        apiRequest<SteamSearchResultDto[]>("/games/search/steam", { method: "GET", params: { q } }),

    searchForFeed: (q: string, page = 1, limit = 20) =>
        apiRequest<{ data: SteamSearchResultDto[]; total: number; page: number; limit: number }>("/games/search/feed", { method: "GET", params: { q, page, limit } }),

    importSteamSearch: (q: string) =>
        apiRequest<GameDto | GameDto[]>("/games/search/steam/import", { method: "POST", params: { q } }),

    importByAppid: (appid: number | string) =>
        apiRequest<GameDto>(`/games/${encodeURIComponent(String(appid))}/import`, { method: "POST" }),

    getUnifiedDetail: (appid: number | string) =>
        apiRequest<UnifiedGameDetailDto>(`/games/${encodeURIComponent(String(appid))}/unified`, { method: "GET" }),

    getExternalData: (appid: number | string) =>
        apiRequest<ExternalGameDataDto>(`/games/${encodeURIComponent(String(appid))}/external`, { method: "GET" }),

    refreshExternalData: (appid: number | string) =>
        apiRequest<ExternalGameDataDto | { message?: string; success?: boolean }>(`/games/${encodeURIComponent(String(appid))}/external/refresh`, { method: "POST" }),

    getBySlug: (slug: string) =>
        apiRequest<GameDto>(`/games/slug/${encodeURIComponent(slug)}`, { method: "GET" }),

    getByAppid: (appid: number | string) =>
        apiRequest<GameDto>(`/games/${encodeURIComponent(String(appid))}`, { method: "GET" }),

    update: (appid: number | string, data: UpdateGameDto) =>
        apiRequest<GameDto>(`/games/${encodeURIComponent(String(appid))}`, { method: "PATCH", body: data }),

    delete: (appid: number | string) =>
        apiRequest<void>(`/games/${encodeURIComponent(String(appid))}`, { method: "DELETE" }),
};

// =========================================================================
// 11. GAME PATCH NOTES SERVICES (/games/{appid}/patch-notes/*)
// =========================================================================
export const gamePatchNotesApi = {
    getAll: (appid: number | string, params?: GetGamePatchNotesParams) =>
        apiRequest<GamePatchNoteDto[] | { data?: GamePatchNoteDto[]; items?: GamePatchNoteDto[]; total?: number }>(`/games/${encodeURIComponent(String(appid))}/patch-notes`, { method: "GET", params: sanitizePaginationParams(params, 50) }),

    create: (appid: number | string, data: CreateGamePatchNoteDto) =>
        apiRequest<GamePatchNoteDto>(`/games/${encodeURIComponent(String(appid))}/patch-notes`, { method: "POST", body: data }),

    getLatest: async (appid: number | string): Promise<GamePatchNoteDto | null> => {
        const res = await gamePatchNotesApi.getAll(appid, { page: 1, limit: 1 });
        const list = Array.isArray(res) ? res : (res?.data ?? res?.items ?? []);
        return list[0] ?? null;
    },

    getById: (appid: number | string, id: string) =>
        apiRequest<GamePatchNoteDto>(`/games/${encodeURIComponent(String(appid))}/patch-notes/${encodeURIComponent(id)}`, { method: "GET" }),

    update: (appid: number | string, id: string, data: UpdateGamePatchNoteDto) =>
        apiRequest<GamePatchNoteDto>(`/games/${encodeURIComponent(String(appid))}/patch-notes/${encodeURIComponent(id)}`, { method: "PATCH", body: data }),

    delete: (appid: number | string, id: string) =>
        apiRequest<void>(`/games/${encodeURIComponent(String(appid))}/patch-notes/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

// =========================================================================
// 16. LIBRARY GAMES SERVICES (/library-games/*)
// =========================================================================
export const libraryGamesApi = {
    getByUserId: (userId: string) =>
        apiRequest<LibraryGameDto[]>(`/users/${encodeURIComponent(userId)}/library-games`, { method: "GET" }),

    getMyLibrary: () =>
        apiRequest<LibraryGameDto[]>("/library-games/me", { method: "GET" }),

    getById: (id: string) =>
        apiRequest<LibraryGameDto>(`/library-games/${encodeURIComponent(id)}`, { method: "GET" }),

    create: (data: CreateLibraryGameDto) =>
        apiRequest<LibraryGameDto>("/library-games", { method: "POST", body: data }),

    sync: (data: CreateLibraryGameDto) =>
        apiRequest<LibraryGameDto>("/library-games/sync", { method: "POST", body: data }),

    update: (id: string, data: UpdateLibraryGameDto) =>
        apiRequest<LibraryGameDto>(`/library-games/${encodeURIComponent(id)}`, { method: "PATCH", body: data }),

    delete: (id: string) =>
        apiRequest<void>(`/library-games/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
