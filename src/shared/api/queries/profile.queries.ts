import { isApiEnabled } from "../client";
import { authApi, profilesApi, usersApi } from "../endpoints/auth.api";
import type { AuthResendVerificationDto, ChangePasswordDto, UpdateProfileDto, UpdateUserSettingsDto } from "../types/auth.types";
import { QUERY_KEYS } from "./queryKeys";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// -------------------------------------------------------------
// 2. Hooks for Profiles
// -------------------------------------------------------------
export function useMyProfileQuery(enabled = true, _userId?: string) {
    return useQuery({
        queryKey: QUERY_KEYS.myProfile,
        queryFn: () => profilesApi.getMyProfile(),
        enabled,
        staleTime: 1000 * 60 * 15, // 15 mins cache
    });
}

export function useUserProfileQuery(username: string) {
    const clean = username.trim().replace(/^@+/, "");
    return useQuery({
        queryKey: QUERY_KEYS.profileByUsername(clean || username),
        queryFn: () => profilesApi.getUserByUsername(username),
        enabled: Boolean(clean) && clean !== "me",
    });
}

export function useProfilePassportQuery(targetUserId?: string, enabled = true) {
    return useQuery({
        queryKey: QUERY_KEYS.profilePassport(targetUserId || ""),
        queryFn: () => profilesApi.getPassport(targetUserId!),
        enabled: Boolean(targetUserId) && enabled && isApiEnabled(),
        staleTime: 1000 * 60 * 5,
        retry: false,
    });
}

export function useCheckUsernameQuery(username: string, enabled = true) {
    const clean = username.trim().replace(/^@+/, "");
    return useQuery({
        queryKey: QUERY_KEYS.checkUsername(clean.toLowerCase()),
        queryFn: () => profilesApi.checkUsername(clean),
        enabled: enabled && clean.length >= 3 && clean.length <= 16 && /^[a-zA-Z0-9_]+$/.test(clean),
        staleTime: 10_000,
    });
}

export function useProfilesListQuery(params?: { page?: number; limit?: number }) {
    return useQuery({
        queryKey: QUERY_KEYS.profilesList(params),
        queryFn: () => profilesApi.getAll(params),
    });
}

export function useUpdateProfileMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: UpdateProfileDto) => profilesApi.updateMyProfile(data),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ["profiles", "me"] });
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.myProfile });
        },
    });
}

// -------------------------------------------------------------
// 6. Hooks for Users & Admin
// -------------------------------------------------------------
export function useUsersListQuery() {
    return useQuery({
        queryKey: QUERY_KEYS.usersList,
        queryFn: () => usersApi.getAll(),
    });
}

export function useUserSessionsQuery(type?: "active" | "history", options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: type ? [...QUERY_KEYS.userSessions, type] : QUERY_KEYS.userSessions,
        queryFn: () => usersApi.getSessions(),
        enabled: options?.enabled ?? true,
        staleTime: 1000 * 60 * 5, // 5 mins cache
    });
}

export function useRevokeSessionMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (sessionId: string) => usersApi.revokeSession(sessionId),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.userSessions });
        },
    });
}

export function useRevokeAllSessionsMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => usersApi.revokeAllSessions(),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.userSessions });
        },
    });
}

export function useChangePasswordMutation() {
    return useMutation({
        mutationFn: (data: ChangePasswordDto) => usersApi.changePassword(data),
    });
}

export function useResendVerificationMutation() {
    return useMutation({
        mutationFn: (data: AuthResendVerificationDto) => authApi.resendVerification(data),
    });
}

export function useUserSettingsQuery(options?: { enabled?: boolean }) {
    return useQuery({
        queryKey: QUERY_KEYS.userSettings,
        queryFn: () => usersApi.getSettings(),
        enabled: options?.enabled ?? true,
        staleTime: 1000 * 60 * 10, // 10 mins cache
    });
}

export function useUpdateUserSettingsMutation() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: UpdateUserSettingsDto) => usersApi.updateSettings(data),
        onSuccess: (updated) => {
            queryClient.setQueryData(QUERY_KEYS.userSettings, updated);
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.userSettings });
            void queryClient.invalidateQueries({ queryKey: ["profiles", "passport"] });
        },
    });
}
