import { apiRequest, performTokenRefresh } from "../client";
import { extractProfileList, extractUserProfile, sanitizePaginationParams } from "../extractors";
import type {
    AuthForgotPasswordDto,
    AuthGoogleLoginDto,
    AuthLoginDto,
    AuthLoginResponse,
    AuthRegisterDto,
    AuthResendVerificationDto,
    AuthResetPasswordDto,
    ChangeEmailDto,
    ChangePasswordDto,
    CheckUsernameResponseDto,
    ProfilePassportDto,
    SteamInitLinkDto,
    SteamInitLinkResponseDto,
    SteamStatusResponseDto,
    UpdateProfileDto,
    UpdateUserSettingsDto,
    UserProfileDto,
    UserSessionDto,
    UserSettingsDto,
} from "../types/auth.types";

function getStoredRefreshToken(): string | null {
    if (typeof window === "undefined") return null;
    return (
        localStorage.getItem("ludon_refresh_token") ||
        localStorage.getItem("refresh_token")
    );
}

function buildRefreshTokenHeader(): Record<string, string> {
    const refreshToken = getStoredRefreshToken();
    return refreshToken ? { "x-refresh-token": refreshToken } : {};
}

// =========================================================================
// 1. AUTH SERVICES (/auth/*)
// =========================================================================
export const authApi = {
    register: (data: AuthRegisterDto) =>
        apiRequest<AuthLoginResponse>("/auth/register", { method: "POST", body: data }),

    verifyEmail: (data: string | { token: string }) => {
        const token = typeof data === "string" ? data : data.token;
        return apiRequest<{ message?: string }>("/auth/verify-email", { method: "GET", params: { token } });
    },

    login: (data: AuthLoginDto) =>
        apiRequest<AuthLoginResponse>("/auth/login", { method: "POST", body: data }),

    logout: (explicitRefreshToken?: string | null, explicitAccessToken?: string | null) => {
        const savedRefreshToken =
            explicitRefreshToken ||
            (typeof window !== "undefined"
                ? localStorage.getItem("ludon_refresh_token") ||
                  localStorage.getItem("refresh_token")
                : null);
        const savedAccessToken =
            explicitAccessToken ||
            (typeof window !== "undefined"
                ? localStorage.getItem("ludon_access_token") ||
                  localStorage.getItem("access_token")
                : null);

        const headers: Record<string, string> = {};
        if (savedRefreshToken) {
            headers["x-refresh-token"] = savedRefreshToken;
        }

        return apiRequest<{ message?: string }>("/auth/logout", {
            method: "POST",
            headers,
            body: savedRefreshToken ? { refreshToken: savedRefreshToken } : undefined,
            token: savedAccessToken || undefined,
            skipAuthRefresh: true,
        });
    },

    me: () =>
        apiRequest<UserProfileDto>("/auth/me", { method: "GET" }),

    googleLogin: (data: AuthGoogleLoginDto) =>
        apiRequest<AuthLoginResponse>("/auth/google", { method: "POST", body: data }),

    changePassword: (data: ChangePasswordDto) =>
        apiRequest<{ message?: string }>("/auth/change-password", { method: "PATCH", body: data }),

    requestEmailChange: (data: ChangeEmailDto) =>
        apiRequest<{ message?: string; pendingEmail?: string }>("/auth/change-email", { method: "PATCH", body: data }),

    cancelEmailChange: () =>
        apiRequest<{ message?: string }>("/auth/change-email", { method: "DELETE" }),

    verifyEmailChange: (token: string) =>
        apiRequest<{ message?: string; email?: string }>("/auth/verify-email-change", { method: "GET", params: { token } }),

    getSessions: () =>
        apiRequest<UserSessionDto[]>("/auth/sessions", {
            method: "GET",
            headers: buildRefreshTokenHeader(),
        }),

    revokeSession: (sessionId: string) =>
        apiRequest<{ message?: string }>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" }),

    revokeAllSessions: () =>
        apiRequest<{ message?: string }>("/auth/sessions", {
            method: "DELETE",
            headers: buildRefreshTokenHeader(),
        }),

    forgotPassword: (data: AuthForgotPasswordDto) =>
        apiRequest<{ message?: string }>("/auth/forgot-password", { method: "POST", body: data }),

    resetPassword: (data: AuthResetPasswordDto) =>
        apiRequest<{ message?: string }>("/auth/reset-password", { method: "POST", body: data }),

    refresh: () =>
        performTokenRefresh().then((token) => ({ accessToken: token || undefined, token: token || undefined })),

    refreshToken: (data?: { refreshToken: string }) =>
        performTokenRefresh(data?.refreshToken).then((token) => ({ accessToken: token || "" })),

    resendVerification: (data: AuthResendVerificationDto) =>
        apiRequest<{ message?: string }>("/auth/resend-verification", { method: "POST", body: data }),
};

// =========================================================================
// 2. USER & SESSION SERVICES (/users/*)
// =========================================================================
export interface AdminUsersQueryParams {
    page?: number;
    limit?: number;
    search?: string;
    role?: "admin" | "moderator" | "user";
}

export interface AdminUserListItem {
    id: string;
    email: string;
    role: string;
    emailVerifiedAt?: string | null;
    pendingEmail?: string | null;
    createdAt?: string;
}

export interface AdminUsersPageResponse {
    data: AdminUserListItem[];
    meta: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
        hasNextPage: boolean;
        hasPreviousPage: boolean;
    };
}

export const usersApi = {
    getAll: (params?: AdminUsersQueryParams) =>
        apiRequest<AdminUsersPageResponse | UserProfileDto[]>("/users", {
            method: "GET",
            params: params
                ? {
                      page: params.page,
                      limit: params.limit,
                      search: params.search,
                      role: params.role,
                  }
                : undefined,
        }),

    getById: (id: string) =>
        apiRequest<UserProfileDto>(`/users/${encodeURIComponent(id)}`, { method: "GET" }),

    getSessions: () =>
        apiRequest<UserSessionDto[]>("/auth/sessions", {
            method: "GET",
            headers: buildRefreshTokenHeader(),
        }),

    revokeSession: async (sessionId: string) => {
        return await apiRequest<{ message?: string }>(`/auth/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
    },

    revokeAllSessions: () =>
        apiRequest<{ message?: string }>("/auth/sessions", {
            method: "DELETE",
            headers: buildRefreshTokenHeader(),
        }),

    changePassword: (data: ChangePasswordDto) =>
        apiRequest<{ message?: string }>("/auth/change-password", { method: "PATCH", body: data }),

    requestEmailChange: (data: ChangeEmailDto) =>
        apiRequest<{ message?: string; pendingEmail?: string }>("/auth/change-email", { method: "PATCH", body: data }),

    cancelEmailChange: () =>
        apiRequest<{ message?: string }>("/auth/change-email", { method: "DELETE" }),

    verifyEmailChange: (token: string) =>
        apiRequest<{ message?: string; email?: string }>("/auth/verify-email-change", { method: "GET", params: { token } }),

    deleteAccount: () =>
        apiRequest<{ message?: string }>("/profiles/me", { method: "DELETE" }),

    getSettings: () =>
        apiRequest<UserSettingsDto>("/users/me/settings", { method: "GET" }),

    updateSettings: (data: UpdateUserSettingsDto) =>
        apiRequest<UserSettingsDto>("/users/me/settings", { method: "PATCH", body: data }),
};

// =========================================================================
// 3. PROFILE SERVICES (/profiles/*)
// =========================================================================
export const profilesApi = {
    getMe: async (): Promise<UserProfileDto> => {
        const raw = await apiRequest<unknown>("/profiles/me", { method: "GET" });
        return extractUserProfile(raw) || (raw as UserProfileDto);
    },

    getMyProfile: () => profilesApi.getMe(),

    getByUsername: async (username: string): Promise<UserProfileDto> => {
        const clean = username.trim().replace(/^@+/, "");
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);

        if (isUuid) {
            const raw = await apiRequest<unknown>(`/profiles/${encodeURIComponent(clean)}`, { method: "GET" });
            const extracted = extractUserProfile(raw);
            if (extracted) return extracted;
            return raw as UserProfileDto;
        }

        try {
            const raw = await apiRequest<unknown>(
                `/profiles/@${encodeURIComponent(clean)}`,
                { method: "GET" }
            );
            if (raw && typeof raw === "object") {
                const obj = raw as Record<string, unknown>;
                if (Array.isArray(obj.data)) {
                    const match = (obj.data as UserProfileDto[]).find(
                        (p) => p.username?.toLowerCase() === clean.toLowerCase()
                    ) || obj.data[0];
                    if (match) return match as UserProfileDto;
                }
            }
            const extracted = extractUserProfile(raw);
            if (extracted) return extracted;
        } catch (err) {
            if (
                err &&
                typeof err === "object" &&
                "status" in err &&
                (err as { status?: number }).status === 403
            ) {
                throw err;
            }
        }

        throw new Error(`Profile not found for username: ${username}`);
    },

    getUserByUsername: (username: string) => profilesApi.getByUsername(username),

    getById: async (id: string): Promise<UserProfileDto> => {
        const raw = await apiRequest<unknown>(`/profiles/${encodeURIComponent(id)}`, { method: "GET" });
        const extracted = extractUserProfile(raw);
        if (extracted) return extracted;
        return raw as UserProfileDto;
    },

    getAll: async (params?: { page?: number; limit?: number }): Promise<UserProfileDto[]> => {
        const raw = await apiRequest<unknown>("/profiles", { method: "GET", params: sanitizePaginationParams(params) });
        return extractProfileList(raw);
    },

    search: async (query: string, page = 1, limit = 10): Promise<UserProfileDto[]> => {
        const raw = await apiRequest<unknown>("/profiles/search", { method: "GET", params: { q: query, page, limit } });
        return extractProfileList(raw);
    },

    updateMe: async (data: UpdateProfileDto): Promise<UserProfileDto> => {
        const raw = await apiRequest<unknown>("/profiles/me", { method: "PATCH", body: data });
        return extractUserProfile(raw) || (raw as UserProfileDto);
    },

    updateMyProfile: (data: UpdateProfileDto) =>
        profilesApi.updateMe(data),

    deleteMe: () =>
        apiRequest<{ message?: string }>("/profiles/me", { method: "DELETE" }),

    deleteUser: (id: string) =>
        apiRequest<void>(`/profiles/${encodeURIComponent(id)}`, { method: "DELETE" }),

    toggleArchived: (status: boolean = true) =>
        apiRequest<{ message?: string; archived?: boolean }>("/profiles/archived", {
            method: "PATCH",
            body: { status },
        }),

    checkUsername: (username: string) =>
        apiRequest<CheckUsernameResponseDto>("/profiles/check-username", {
            method: "GET",
            params: { username },
        }),

    getPassport: (userIdOrUsername: string): Promise<ProfilePassportDto> => {
        const clean = userIdOrUsername.trim();
        const path = clean.startsWith("@")
            ? `/profiles/@${encodeURIComponent(clean.slice(1))}/passport`
            : `/profiles/${encodeURIComponent(clean)}/passport`;
        return apiRequest<ProfilePassportDto>(path, { method: "GET" });
    },
};

// =========================================================================
// 4. STEAM LINK & LIBRARY SERVICES (/auth/steam/*, /users/me/steam*)
// =========================================================================
export const steamApi = {
    initLink: (data?: SteamInitLinkDto) =>
        apiRequest<SteamInitLinkResponseDto>("/auth/steam/link/init", {
            method: "POST",
            body: data,
        }),

    getStatus: (options?: { refresh?: boolean; includeGames?: boolean }) => {
        const params: Record<string, string> = {};
        if (options?.refresh) {
            params.refresh = "true";
        }
        if (options?.includeGames === false) {
            params.includeGames = "false";
        }
        return apiRequest<SteamStatusResponseDto>("/users/me/steam", {
            method: "GET",
            params: Object.keys(params).length > 0 ? params : undefined,
        });
    },

    getUserLibrary: (userId: string, refresh = false) =>
        apiRequest<SteamStatusResponseDto>(`/users/${encodeURIComponent(userId)}/steam-library`, {
            method: "GET",
            params: refresh ? { refresh: "true" } : undefined,
        }),
};
