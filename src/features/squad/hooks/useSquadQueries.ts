import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { squadsApi, isApiEnabled, type ApiPaginationMeta } from "@/shared/api";
import type {
    CreateSquadDto,
    SquadDto,
    SquadStatus,
    SquadVoiceChannel,
    UpdateSquadAccessDto,
} from "@/shared/api/types";
import { translate } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";

export interface SquadBrowseParams {
    page: number;
    limit: number;
    game?: string;
    region?: string;
    q?: string;
    status?: SquadStatus;
    voiceChannel?: SquadVoiceChannel;
}

interface SquadBrowseResponse {
    data: SquadDto[];
    meta: ApiPaginationMeta;
}

export const SQUAD_QUERY_KEYS = {
    all: ["squads"] as const,
    browseRoot: ["squads", "browse"] as const,
    browse: (params: SquadBrowseParams, viewerId?: string | null) =>
        ["squads", "browse", params, viewerId ?? "guest"] as const,
    rail: ["squads", "rail"] as const,
    mine: ["squads", "mine"] as const,
};

export function useSquadsQuery(
    params: SquadBrowseParams,
    enabled = true,
    isRealtimeConnected = false,
    viewerId?: string | null
) {
    return useQuery({
        queryKey: SQUAD_QUERY_KEYS.browse(params, viewerId),
        queryFn: () => squadsApi.getAll(params),
        enabled: enabled && isApiEnabled(),
        placeholderData: keepPreviousData,
        staleTime: 15_000,
        refetchInterval: isRealtimeConnected ? false : 30_000,
    });
}

export function useSquadGameRailQuery(enabled = true) {
    return useQuery({
        queryKey: SQUAD_QUERY_KEYS.rail,
        queryFn: () => squadsApi.getGamesSummary(),
        enabled: enabled && isApiEnabled(),
        staleTime: 30_000,
    });
}

export function useMySquadsQuery(enabled: boolean) {
    return useQuery({
        queryKey: SQUAD_QUERY_KEYS.mine,
        queryFn: () => squadsApi.getMine(),
        enabled: enabled && isApiEnabled(),
        staleTime: 15_000,
    });
}

function getErrorMessage(err: unknown, fallback: string): string {
    return err instanceof Error && err.message ? err.message : fallback;
}

export function useSquadMutations() {
    const queryClient = useQueryClient();

    const patchSquadInCache = (updated: SquadDto) => {
        queryClient.setQueriesData<SquadBrowseResponse>(
            { queryKey: SQUAD_QUERY_KEYS.browseRoot },
            (old) =>
                old
                    ? { ...old, data: old.data.map((s) => (s.id === updated.id ? updated : s)) }
                    : old
        );
        queryClient.setQueryData<SquadDto[]>(SQUAD_QUERY_KEYS.mine, (old) => {
            if (!old) return old;
            const exists = old.some((s) => s.id === updated.id);
            if (!updated.isJoined) return old.filter((s) => s.id !== updated.id);
            return exists
                ? old.map((s) => (s.id === updated.id ? updated : s))
                : [updated, ...old];
        });
    };

    const removeSquadFromCache = (squadId: string) => {
        queryClient.setQueriesData<SquadBrowseResponse>(
            { queryKey: SQUAD_QUERY_KEYS.browseRoot },
            (old) => {
                if (!old) return old;
                const existed = old.data.some((s) => s.id === squadId);
                if (!existed) return old;
                return {
                    ...old,
                    data: old.data.filter((s) => s.id !== squadId),
                    meta: { ...old.meta, total: Math.max(0, old.meta.total - 1) },
                };
            }
        );
        queryClient.setQueryData<SquadDto[]>(SQUAD_QUERY_KEYS.mine, (old) =>
            old ? old.filter((s) => s.id !== squadId) : old
        );
    };

    const invalidateBrowseAndRail = () => {
        void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.browseRoot });
        void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.rail });
    };

    const createMutation = useMutation({
        mutationFn: (payload: CreateSquadDto) => squadsApi.create(payload),
        onSuccess: (created: SquadDto) => {
            queryClient.setQueryData<SquadDto[]>(SQUAD_QUERY_KEYS.mine, (old) =>
                old ? [created, ...old] : [created]
            );
            invalidateBrowseAndRail();
            toast.success(translate("squad.toasts.created"));
        },
        onError: (err) => {
            toast.error(getErrorMessage(err, translate("squad.toasts.createError")));
        },
    });

    const joinMutation = useMutation({
        mutationFn: (squadId: string) => squadsApi.join(squadId),
        onSuccess: (updated: SquadDto) => {
            // Patch directly without refetching the whole active list to avoid redundant re-renders
            patchSquadInCache(updated);
            toast.success(translate("squad.toasts.joined", { title: updated.title }));
        },
        onError: (err) => {
            // Re-sync list if room state became stale (full/closed) between polls
            void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.browseRoot });
            void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.rail });
            toast.error(getErrorMessage(err, translate("squad.toasts.joinError")));
        },
    });

    const leaveMutation = useMutation({
        mutationFn: (squadId: string) => squadsApi.leave(squadId),
        onSuccess: (res, squadId) => {
            if (res.closed) {
                removeSquadFromCache(squadId);
                void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.rail });
            } else if (res.squad) {
                patchSquadInCache(res.squad);
            }
            toast.info(
                res.closed
                    ? translate("squad.toasts.leftClosed")
                    : translate("squad.toasts.left")
            );
        },
        onError: (err) => {
            toast.error(getErrorMessage(err, translate("squad.toasts.leaveError")));
        },
    });

    const kickMutation = useMutation({
        mutationFn: ({ squadId, targetUserId }: { squadId: string; targetUserId: string }) =>
            squadsApi.kickMember(squadId, targetUserId),
        onSuccess: (updated: SquadDto) => {
            patchSquadInCache(updated);
            toast.info(translate("squad.toasts.kicked"));
        },
        onError: (err) => {
            void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.browseRoot });
            void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.mine });
            void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.rail });
            toast.error(getErrorMessage(err, translate("squad.toasts.kickError")));
        },
    });

    const toggleStatusMutation = useMutation({
        mutationFn: ({ squadId, status }: { squadId: string; status: SquadStatus }) =>
            squadsApi.updateStatus(squadId, status),
        onSuccess: (updated: SquadDto) => {
            patchSquadInCache(updated);
            void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.rail });
            toast.success(
                updated.status === "closed"
                    ? translate("squad.toasts.statusClosed")
                    : translate("squad.toasts.statusReopened")
            );
        },
        onError: (err) => {
            toast.error(getErrorMessage(err, translate("squad.toasts.statusError")));
        },
    });

    const updateAccessMutation = useMutation({
        mutationFn: ({ squadId, data }: { squadId: string; data: UpdateSquadAccessDto }) =>
            squadsApi.updateAccess(squadId, data),
        onSuccess: (updated: SquadDto) => {
            patchSquadInCache(updated);
            toast.success(translate("squad.toasts.accessUpdated"));
        },
        onError: (err) => {
            toast.error(getErrorMessage(err, translate("squad.toasts.accessUpdateError")));
        },
    });

    const deleteMutation = useMutation({
        mutationFn: (squadId: string) => squadsApi.remove(squadId),
        onSuccess: (_res, squadId) => {
            removeSquadFromCache(squadId);
            invalidateBrowseAndRail();
            toast.success(translate("squad.toasts.deleted"));
        },
        onError: (err) => {
            toast.error(getErrorMessage(err, translate("squad.toasts.deleteError")));
        },
    });

    return {
        createMutation,
        joinMutation,
        leaveMutation,
        kickMutation,
        toggleStatusMutation,
        updateAccessMutation,
        deleteMutation,
    };
}
