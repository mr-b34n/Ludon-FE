import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Socket } from "socket.io-client";
import type { SquadDto, SquadMemberDto, SquadStatus } from "@/shared/api/types";
import type { ApiPaginationMeta } from "@/shared/api";
import {
    getActiveNotificationSocket,
    subscribeNotificationSocket,
} from "@/features/notification/hooks/useNotificationSocket";
import { SQUAD_QUERY_KEYS } from "./useSquadQueries";

interface SquadBrowseResponse {
    data: SquadDto[];
    meta: ApiPaginationMeta;
}

export interface SquadPublicRealtimePatch {
    id: string;
    leaderId: string;
    leader: SquadDto["leader"];
    hasDiscordLink: boolean;
    hasRoomCode: boolean;
    maxMembers: number;
    memberCount: number;
    status: SquadStatus;
    expiresAt?: string | null;
    members: SquadMemberDto[];
    updatedAt: string;
}

export interface SquadPatchedEvent {
    squad: SquadPublicRealtimePatch;
    reason: "joined" | "left" | "kicked" | "status_changed";
    kickedUserId?: string;
}

export interface SquadAccessFlagsEvent {
    squadId: string;
    hasDiscordLink: boolean;
    hasRoomCode: boolean;
    updatedAt: string;
}

export interface SquadAccessUpdatedEvent extends SquadAccessFlagsEvent {
    discordUrl: string | null;
    roomCode: string | null;
}

export interface SquadListChangedEvent {
    squadId?: string;
    reason: "created" | "removed" | "closed" | "expired";
}

export function applySquadPublicPatch(
    existing: SquadDto,
    patch: SquadPublicRealtimePatch,
    currentUserId?: string
): SquadDto {
    const isJoined = Boolean(
        currentUserId && patch.members.some((member) => member.userId === currentUserId)
    );
    const isLeader = Boolean(currentUserId && patch.leaderId === currentUserId);

    return {
        ...existing,
        leaderId: patch.leaderId,
        leader: patch.leader,
        hasDiscordLink: patch.hasDiscordLink,
        hasRoomCode: patch.hasRoomCode,
        discordUrl: isJoined ? existing.discordUrl : null,
        roomCode: isJoined ? existing.roomCode : null,
        maxMembers: patch.maxMembers,
        memberCount: patch.memberCount,
        status: patch.status,
        expiresAt: patch.expiresAt ?? existing.expiresAt,
        isJoined,
        isLeader,
        members: patch.members,
        updatedAt: patch.updatedAt,
    };
}

export function applySquadAccessFlags(
    existing: SquadDto,
    flags: SquadAccessFlagsEvent
): SquadDto {
    return {
        ...existing,
        hasDiscordLink: flags.hasDiscordLink,
        hasRoomCode: flags.hasRoomCode,
        discordUrl: flags.hasDiscordLink ? existing.discordUrl : null,
        roomCode: flags.hasRoomCode ? existing.roomCode : null,
        updatedAt: flags.updatedAt,
    };
}

export function applySquadAccessUpdate(
    existing: SquadDto,
    update: SquadAccessUpdatedEvent
): SquadDto {
    if (!existing.isJoined) {
        return applySquadAccessFlags(existing, update);
    }
    return {
        ...existing,
        hasDiscordLink: update.hasDiscordLink,
        hasRoomCode: update.hasRoomCode,
        discordUrl: update.discordUrl,
        roomCode: update.roomCode,
        updatedAt: update.updatedAt,
    };
}

export function useSquadRealtime(currentUserId?: string): boolean {
    const queryClient = useQueryClient();
    const [isConnected, setIsConnected] = useState<boolean>(() =>
        Boolean(getActiveNotificationSocket()?.connected)
    );
    const userIdRef = useRef(currentUserId);
    const hasConnectedOnceRef = useRef(false);

    useEffect(() => {
        userIdRef.current = currentUserId;
    }, [currentUserId]);

    useEffect(() => {
        if (!currentUserId) {
            return;
        }

        const updateBrowseCaches = (
            squadId: string,
            updater: (existing: SquadDto) => SquadDto
        ) => {
            queryClient.setQueriesData<SquadBrowseResponse>(
                { queryKey: SQUAD_QUERY_KEYS.browseRoot },
                (old) => {
                    if (!old || !old.data.some((s) => s.id === squadId)) return old;
                    return {
                        ...old,
                        data: old.data.map((s) => (s.id === squadId ? updater(s) : s)),
                    };
                }
            );
        };

        const handlePatched = (ev: SquadPatchedEvent) => {
            if (!ev?.squad?.id) return;
            const viewerId = userIdRef.current;
            const squadId = ev.squad.id;

            updateBrowseCaches(squadId, (existing) =>
                applySquadPublicPatch(existing, ev.squad, viewerId)
            );

            queryClient.setQueryData<SquadDto[]>(SQUAD_QUERY_KEYS.mine, (old) => {
                if (!old) return old;
                const existed = old.some((s) => s.id === squadId);
                if (!existed) return old;
                const viewerStillJoined = Boolean(
                    viewerId && ev.squad.members.some((m) => m.userId === viewerId)
                );
                if (!viewerStillJoined) {
                    return old.filter((s) => s.id !== squadId);
                }
                return old.map((s) =>
                    s.id === squadId ? applySquadPublicPatch(s, ev.squad, viewerId) : s
                );
            });

            if (ev.reason === "status_changed") {
                void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.rail });
            }
        };

        const handleAccessFlags = (ev: SquadAccessFlagsEvent) => {
            if (!ev?.squadId) return;
            updateBrowseCaches(ev.squadId, (existing) =>
                applySquadAccessFlags(existing, ev)
            );
            queryClient.setQueryData<SquadDto[]>(SQUAD_QUERY_KEYS.mine, (old) => {
                if (!old || !old.some((s) => s.id === ev.squadId)) return old;
                return old.map((s) =>
                    s.id === ev.squadId ? applySquadAccessFlags(s, ev) : s
                );
            });
        };

        const handleAccessUpdated = (ev: SquadAccessUpdatedEvent) => {
            if (!ev?.squadId) return;
            updateBrowseCaches(ev.squadId, (existing) =>
                applySquadAccessUpdate(existing, ev)
            );
            queryClient.setQueryData<SquadDto[]>(SQUAD_QUERY_KEYS.mine, (old) => {
                if (!old || !old.some((s) => s.id === ev.squadId)) return old;
                return old.map((s) =>
                    s.id === ev.squadId ? applySquadAccessUpdate(s, ev) : s
                );
            });
        };

        const handleListChanged = (ev: SquadListChangedEvent) => {
            if (!ev?.reason) return;
            if ((ev.reason === "removed" || ev.reason === "closed") && ev.squadId) {
                const targetId = ev.squadId;
                queryClient.setQueriesData<SquadBrowseResponse>(
                    { queryKey: SQUAD_QUERY_KEYS.browseRoot },
                    (old) => {
                        if (!old || !old.data.some((s) => s.id === targetId)) return old;
                        return {
                            ...old,
                            data: old.data.filter((s) => s.id !== targetId),
                            meta: {
                                ...old.meta,
                                total: Math.max(0, old.meta.total - 1),
                            },
                        };
                    }
                );
                queryClient.setQueryData<SquadDto[]>(SQUAD_QUERY_KEYS.mine, (old) => {
                    if (!old || !old.some((s) => s.id === targetId)) return old;
                    return old.filter((s) => s.id !== targetId);
                });
                void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.rail });
                return;
            }

            void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.browseRoot });
            void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.rail });
        };

        let attachedSocket: Socket | null = null;

        const onConnect = () => {
            setIsConnected(true);
            attachedSocket?.emit("squad:subscribe");
            if (hasConnectedOnceRef.current) {
                void queryClient.invalidateQueries({ queryKey: SQUAD_QUERY_KEYS.all });
            } else {
                hasConnectedOnceRef.current = true;
            }
        };

        const onDisconnect = () => {
            setIsConnected(false);
        };

        const detach = () => {
            if (!attachedSocket) return;
            if (attachedSocket.connected) {
                attachedSocket.emit("squad:unsubscribe");
            }
            attachedSocket.off("connect", onConnect);
            attachedSocket.off("disconnect", onDisconnect);
            attachedSocket.off("squad:patched", handlePatched);
            attachedSocket.off("squad:access_flags", handleAccessFlags);
            attachedSocket.off("squad:access_updated", handleAccessUpdated);
            attachedSocket.off("squad:list_changed", handleListChanged);
            attachedSocket = null;
        };

        const attach = (socket: Socket | null, syncState = true) => {
            if (attachedSocket === socket) return;
            detach();
            if (!socket) {
                if (syncState) setIsConnected(false);
                return;
            }
            attachedSocket = socket;
            socket.on("connect", onConnect);
            socket.on("disconnect", onDisconnect);
            socket.on("squad:patched", handlePatched);
            socket.on("squad:access_flags", handleAccessFlags);
            socket.on("squad:access_updated", handleAccessUpdated);
            socket.on("squad:list_changed", handleListChanged);

            if (socket.connected) {
                if (syncState) setIsConnected(true);
                hasConnectedOnceRef.current = true;
                socket.emit("squad:subscribe");
            } else if (syncState) {
                setIsConnected(false);
            }
        };

        attach(getActiveNotificationSocket(), false);
        const unsubscribe = subscribeNotificationSocket((nextSocket) => {
            attach(nextSocket, true);
        });

        return () => {
            unsubscribe();
            detach();
        };
    }, [currentUserId, queryClient]);

    return Boolean(currentUserId) && isConnected;
}
