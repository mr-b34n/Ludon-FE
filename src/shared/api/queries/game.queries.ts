import { isApiEnabled } from "../client";
import { gamePatchNotesApi, gamesApi, libraryGamesApi } from "../endpoints/game.api";
import type { CreateGameDto, CreateGamePatchNoteDto, CreateLibraryGameDto, GetGamePatchNotesParams, GetGamesParams, UpdateGameDto, UpdateGamePatchNoteDto, UpdateLibraryGameDto } from "../types/game.types";
import { QUERY_KEYS } from "./queryKeys";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// -------------------------------------------------------------
// 8. Hooks for Games (/games/*)
// -------------------------------------------------------------
export function useGamesQuery(
    params?: GetGamesParams,
    options?: { enabled?: boolean; staleTime?: number }
) {
    return useQuery({
        queryKey: QUERY_KEYS.games(params as Record<string, unknown>),
        queryFn: () => gamesApi.getAll(params),
        enabled: options?.enabled !== undefined ? options.enabled : isApiEnabled(),
        ...options,
    });
}

export function useGameDetailBySlugQuery(slug: string) {
    return useQuery({
        queryKey: QUERY_KEYS.gameBySlug(slug),
        queryFn: () => gamesApi.getBySlug(slug),
        enabled: isApiEnabled() && Boolean(slug),
    });
}

export function useGameDetailByAppidQuery(appid: number | string) {
    const appidNum = Number(appid);
    return useQuery({
        queryKey: QUERY_KEYS.gameByAppid(appid),
        queryFn: () => gamesApi.getByAppid(appid),
        enabled: isApiEnabled() && Number.isInteger(appidNum) && appidNum > 0,
    });
}

export function useUnifiedGameDetailQuery(appid: number | string | undefined | null) {
    const appidNum = Number(appid);
    return useQuery({
        queryKey: ["games", "unified", String(appid || "")],
        queryFn: () => gamesApi.getUnifiedDetail(appid!),
        enabled: isApiEnabled() && Number.isInteger(appidNum) && appidNum > 0,
        staleTime: 1000 * 60 * 5, // 5 minutes cache
    });
}

export function useCreateGameMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (dto: CreateGameDto) => gamesApi.create(dto),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["games"] });
        },
    });
}

export function useUpdateGameMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ appid, dto }: { appid: number | string; dto: UpdateGameDto }) =>
            gamesApi.update(appid, dto),
        onSuccess: (_data, { appid }) => {
            void queryClient.invalidateQueries({ queryKey: ["games"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.gameByAppid(appid) });
        },
    });
}

export function useDeleteGameMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (appid: number | string) => gamesApi.delete(appid),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["games"] });
        },
    });
}

// -------------------------------------------------------------
// 9. Hooks for Game Patch Notes (/games/{appid}/patch-notes/*)
// -------------------------------------------------------------
export function useGamePatchNotesQuery(appid: number | string, params?: GetGamePatchNotesParams) {
    const appidNum = Number(appid);
    return useQuery({
        queryKey: QUERY_KEYS.gamePatchNotes(appid, params as Record<string, unknown>),
        queryFn: () => gamePatchNotesApi.getAll(appid, params),
        enabled: isApiEnabled() && Number.isInteger(appidNum) && appidNum > 0,
    });
}

export function useGamePatchNoteDetailQuery(appid: number | string, id: string) {
    return useQuery({
        queryKey: QUERY_KEYS.gamePatchNoteById(appid, id),
        queryFn: () => gamePatchNotesApi.getById(appid, id),
        enabled: Boolean(appid && id),
    });
}

export function useCreateGamePatchNoteMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ appid, dto }: { appid: number | string; dto: CreateGamePatchNoteDto }) =>
            gamePatchNotesApi.create(appid, dto),
        onSuccess: (_data, { appid }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.gamePatchNotes(appid) });
        },
    });
}

export function useUpdateGamePatchNoteMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ appid, id, dto }: { appid: number | string; id: string; dto: UpdateGamePatchNoteDto }) =>
            gamePatchNotesApi.update(appid, id, dto),
        onSuccess: (_data, { appid, id }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.gamePatchNotes(appid) });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.gamePatchNoteById(appid, id) });
        },
    });
}

export function useDeleteGamePatchNoteMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ appid, id }: { appid: number | string; id: string }) =>
            gamePatchNotesApi.delete(appid, id),
        onSuccess: (_data, { appid }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.gamePatchNotes(appid) });
        },
    });
}

// -------------------------------------------------------------
// 12. Hooks for Library Games
// -------------------------------------------------------------
export function useLibraryGamesQuery(userId: string, enabled = true) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId);
    return useQuery({
        queryKey: QUERY_KEYS.libraryGames(userId),
        queryFn: () => libraryGamesApi.getByUserId(userId),
        enabled: isUuid && enabled,
    });
}

export function useCreateLibraryGameMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateLibraryGameDto) => libraryGamesApi.create(data),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["library-games"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.steamStatus });
        },
    });
}

export function useSyncLibraryGameMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateLibraryGameDto) => libraryGamesApi.sync(data),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["library-games"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.steamStatus });
        },
    });
}

export function useUpdateLibraryGameMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateLibraryGameDto }) =>
            libraryGamesApi.update(id, data),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["library-games"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.steamStatus });
        },
    });
}

export function useDeleteLibraryGameMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => libraryGamesApi.delete(id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["library-games"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.steamStatus });
        },
    });
}

// -------------------------------------------------------------
// 14. Extended Games Hooks
// -------------------------------------------------------------
export function useLatestGamePatchNoteQuery(appid: number | string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.gamePatchNoteLatest(appid),
        queryFn: () => gamePatchNotesApi.getLatest(appid),
        enabled: (options?.enabled ?? true) && !!appid,
    });
}

export function useSyncSteamMutation(appid: number | string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => gamesApi.syncSteam(appid),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["games"] });
        },
    });
}

export function useMyLibraryGamesQuery(options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.myLibraryGames,
        queryFn: () => libraryGamesApi.getMyLibrary(),
        enabled: (options?.enabled ?? true) && isApiEnabled(),
    });
}

export function useSearchGamesQuery(q: string, page = 1, limit = 20, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: ["games", "search", q, page, limit],
        queryFn: () => gamesApi.search(q, page, limit),
        enabled: (options?.enabled ?? true) && isApiEnabled() && !!q && q.trim().length >= 1,
    });
}

export function useSteamSearchQuery(q: string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.steamSearch(q),
        queryFn: () => gamesApi.searchSteam(q),
        enabled: (options?.enabled ?? true) && !!q && q.trim().length >= 2,
    });
}

export function useImportSteamSearchMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (q: string) => gamesApi.importSteamSearch(q),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["games"] });
        },
    });
}

export function useImportGameByAppidMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (appid: number | string) => gamesApi.importByAppid(appid),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["games"] });
        },
    });
}

export function useExternalGameDataQuery(appid: number | string, options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.externalGameData(appid),
        queryFn: () => gamesApi.getExternalData(appid),
        enabled: (options?.enabled ?? true) && !!appid,
    });
}

export function useRefreshExternalGameDataMutation(appid: number | string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => gamesApi.refreshExternalData(appid),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.externalGameData(appid) });
        },
    });
}
