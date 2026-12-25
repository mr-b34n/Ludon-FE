import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useHotkeys } from "@/shared/hooks/useHotkeys";
import { useAuthStore } from "@/features/auth";
import { useDocumentTitle } from "@/shared/hooks/useDocumentTitle";
import { usePostsStore, getCurrentAuthor } from "@/features/post";
import { AppIcon } from "@/shared/components/ui/Icon";
import { EmptyState, ErrorState, ImageCropperModal } from "@/shared/components/ui";
import { Warning } from "@phosphor-icons/react";
import { toast } from "@/shared/store/useToastStore";
import { FEATURE_FLAGS } from "@/shared/config/featureFlags";

import { ProfileHero } from "./ProfileHero";
import { ProfileIdentityRail } from "./ProfileIdentityRail";
import { ProfileTabBar } from "./ProfileTabBar";
import { ProfileSkeleton } from "./ProfileSkeleton";

import { DEFAULT_COVER, COMMUNITY_REPUTATIONS } from "../constants";
import { mapCredibilityBadgesToDisplay } from "../utils/credibilityBadgeHelpers";
import type { ProfileTab, ProfileIdentity } from "../types";
import { MAX_BIO_CHAR_LIMIT } from "../bio/constants";
import { getBioCharacterCount, parseBio } from "../bio/bioDocument";
import {
    getDisplayNameError,
    parseInitialProfileTab,
    resolveEffectiveProfileTab,
    sanitizeGearRecord,
} from "../utils/profileHelpers";
import { useProfileIdentity } from "../hooks/useProfileIdentity";
import { useProfileFriendships } from "../hooks/useProfileFriendships";
import { useProfileGuestbookAndLibrary } from "../hooks/useProfileGuestbookAndLibrary";
import { GamesTab } from "./tabs/GamesTab";
import { CommunitiesTab } from "./tabs/CommunitiesTab";
import { PostsTab } from "./tabs/PostsTab";
import { FriendsTab } from "./tabs/FriendsTab";
import { AchievementsTab } from "./tabs/AchievementsTab";
import { GuestbookTab } from "./tabs/GuestbookTab";
import { BadgeSelectorModal } from "./BadgeSelectorModal";
import { CredibilityProgressCard } from "./CredibilityProgressCard";
import { CredibilityLedgerModal } from "./CredibilityLedgerModal";
import { ShareProfileModal } from "./passport/ShareProfileModal";
import {
    buildProfileShareUrl,
    type PassportCardRenderData,
} from "./passport/passportCanvasRenderer";
import { BookmarkList } from "@/features/bookmark";
import { ReportModal } from "@/features/report";
import { useQueryClient } from "@tanstack/react-query";
import {
    useMyProfileQuery,
    useUserProfileQuery,
    useProfilePassportQuery,
    useUpdateProfileMutation,
    usePostsQuery,
    useCommunitiesQuery,
    useMySteamStatusQuery,
    useUserSteamLibraryQuery,
    useRefreshSteamStatusMutation,
    useMyCredibilityQuery,
    useUserCredibilityQuery,
    useBadgeCatalogQuery,
    useUserBadgesQuery,
} from "@/shared/api/useQueries";
import { useSteamCallbackFeedback } from "@/features/steam/hooks/useSteamCallbackFeedback";
import { useSteamLinkAction } from "@/features/steam/hooks/useSteamLinkAction";
import { buildSteamInitRedirectPath } from "@/features/steam/utils/steamLinkHelpers";
import type { UpdateProfileDto, CommunityDto } from "@/shared/api/types";
import { extractPostList, extractCommunityList, extractUserProfile, mapPostDtoToPostData } from "@/shared/api";
import type { PostData } from "@/features/post";
import { uploadImageToR2 } from "@/shared/services/upload-service";
import { validateImageFile } from "@/shared/utils/image-processor";

function dataUrlToFile(dataUrl: string, filename: string): File {
    const arr = dataUrl.split(",");
    const mimeMatch = arr[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
}

interface UserProfileProps {
    userId: string;
}

export const UserProfile = ({ userId }: UserProfileProps) => {
    const { t, language } = useTranslation();
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const authLoading = useAuthStore((state) => state.loading);
    const updateUser = useAuthStore((state) => state.updateUser);
    const customAvatar = useAuthStore((state) => state.customAvatar);
    const setCustomAvatar = useAuthStore((state) => state.setCustomAvatar);
    const isLoggedIn = !!user;
    const currentAuthor = getCurrentAuthor();

    const isOwnProfile = Boolean(
        isLoggedIn &&
            (!userId ||
                userId === "me" ||
                userId === user?.id ||
                (user?.username && (userId === `@${user.username}` || userId === user.username)))
    );

    const cleanUsername = userId?.replace(/^@/, "");
    const isUnauthMeRoute = !isLoggedIn && (!userId || cleanUsername === "me");
    const {
        data: rawMyProfileData,
        isLoading: isMyProfileLoading,
        isError: isMyProfileError,
    } = useMyProfileQuery(isOwnProfile && isLoggedIn);
    const {
        data: rawOtherUserProfileData,
        isLoading: isOtherProfileLoading,
        isError: isOtherProfileError,
    } = useUserProfileQuery(
        !isOwnProfile && !!cleanUsername && cleanUsername !== "me" ? cleanUsername : ""
    );
    const myProfileData = useMemo(() => extractUserProfile(rawMyProfileData), [rawMyProfileData]);
    const otherUserProfileData = useMemo(() => extractUserProfile(rawOtherUserProfileData), [rawOtherUserProfileData]);
    const updateProfileMutation = useUpdateProfileMutation();

    useEffect(() => {
        if (!isOwnProfile || !myProfileData) return;
        const currentUser = useAuthStore.getState().user;
        if (!currentUser) return;

        const isMatchingUser =
            !currentUser.id ||
            !myProfileData.id ||
            currentUser.id === myProfileData.id ||
            (currentUser.username && myProfileData.username && currentUser.username === myProfileData.username);

        if (!isMatchingUser) return;

        const nextName = myProfileData.name || myProfileData.username;
        const nextUsername = myProfileData.username;
        const nextAvatar = myProfileData.avatarUrl || undefined;
        const nextVerified =
            myProfileData.isVerified === true ||
            (myProfileData as { isEmailVerified?: boolean }).isEmailVerified === true;

        const needsUpdate =
            (myProfileData.id && currentUser.id !== myProfileData.id) ||
            (nextName && currentUser.name !== nextName) ||
            (nextUsername && currentUser.username !== nextUsername) ||
            (nextAvatar && (currentUser.avatarUrl !== nextAvatar || currentUser.avatar_url !== nextAvatar)) ||
            currentUser.isVerified !== nextVerified;

        if (!needsUpdate) return;

        updateUser({
            id: myProfileData.id,
            name: nextName,
            username: nextUsername,
            avatarUrl: nextAvatar,
            avatar_url: nextAvatar,
            isVerified: nextVerified,
        });
    }, [isOwnProfile, myProfileData, updateUser]);

    const queryClient = useQueryClient();

    const triggerToast = (isSuccess = true, customMsg?: string) => {
        const message = customMsg || (isSuccess ? t("profile.editSuccess") : t("profile.editError"));
        if (isSuccess) {
            toast.success(message);
        } else {
            toast.error(message);
        }
    };

    const handleUploadAvatar = async (file: File, previousState: { avatarUrl?: string; customAvatar: string | null }) => {
        toast.info(t("profile.uploading"));
        try {
            const result = await uploadImageToR2({ file, type: "avatar" });
            const newUrl = result.avatarUrl || (result.url as string) || (result.imageUrl as string);
            if (newUrl) {
                setIdentity((prev: ProfileIdentity) => ({ ...prev, avatarUrl: newUrl }));
                updateUser({ avatarUrl: newUrl });
                setCustomAvatar(newUrl);
            }
            queryClient.invalidateQueries({ queryKey: ["user-profile"] });
            queryClient.invalidateQueries({ queryKey: ["my-profile"] });
            queryClient.invalidateQueries({ queryKey: ["profiles"] });
            toast.success(t("profile.uploadSuccess"));
        } catch (err: unknown) {
            setCustomAvatar(previousState.customAvatar);
            setIdentity((prev: ProfileIdentity) => ({ ...prev, avatarUrl: previousState.avatarUrl }));
            const msg = (err as { message?: string })?.message || t("profile.uploadFailed");
            toast.error(msg);
        }
    };

    const handleUploadCover = async (file: File, previousState: { coverUrl?: string; customBg: string }) => {
        toast.info(t("profile.uploading"));
        try {
            const result = await uploadImageToR2({ file, type: "cover" });
            const newUrl = result.coverUrl || (result.url as string) || (result.imageUrl as string);
            if (newUrl) {
                setIdentity((prev: ProfileIdentity) => ({ ...prev, coverUrl: newUrl }));
                setCustomBg(newUrl);
            }
            queryClient.invalidateQueries({ queryKey: ["user-profile"] });
            queryClient.invalidateQueries({ queryKey: ["my-profile"] });
            queryClient.invalidateQueries({ queryKey: ["profiles"] });
            toast.success(t("profile.uploadSuccess"));
        } catch (err: unknown) {
            setCustomBg(previousState.customBg);
            setIdentity((prev: ProfileIdentity) => ({ ...prev, coverUrl: previousState.coverUrl }));
            const msg = (err as { message?: string })?.message || t("profile.uploadFailed");
            toast.error(msg);
        }
    };

    const handleSelectAvatarFile = (file: File) => {
        try {
            validateImageFile(file, "avatar");
        } catch (err: unknown) {
            toast.error((err as { message?: string })?.message || t("upload.errInvalidFormat"));
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setRawAvatarSrc(reader.result);
            }
        };
        reader.onerror = () => {
            toast.error(t("upload.errCorruptedImage", { defaultValue: "Không thể đọc tệp ảnh này." }));
        };
        reader.readAsDataURL(file);
    };

    const handleSaveCroppedAvatar = async (croppedDataUrl: string, croppedFile?: File) => {
        const previousState = { avatarUrl: identity.avatarUrl, customAvatar };
        setRawAvatarSrc(null);
        setCustomAvatar(croppedDataUrl);
        setIdentity((prev: ProfileIdentity) => ({ ...prev, avatarUrl: croppedDataUrl }));
        const fileToUpload = croppedFile || dataUrlToFile(croppedDataUrl, "avatar.jpg");
        await handleUploadAvatar(fileToUpload, previousState);
    };

    const handleSelectCoverFile = (file: File) => {
        try {
            validateImageFile(file, "cover");
        } catch (err: unknown) {
            toast.error((err as { message?: string })?.message || t("upload.errInvalidFormat"));
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string") {
                setRawCoverSrc(reader.result);
            }
        };
        reader.onerror = () => {
            toast.error(t("upload.errCorruptedImage", { defaultValue: "Không thể đọc tệp ảnh này." }));
        };
        reader.readAsDataURL(file);
    };

    const handleSaveCroppedCover = async (croppedDataUrl: string, croppedFile?: File) => {
        const previousState = { coverUrl: identity.coverUrl, customBg };
        setRawCoverSrc(null);
        setCustomBg(croppedDataUrl);
        setIdentity((prev: ProfileIdentity) => ({ ...prev, coverUrl: croppedDataUrl }));
        const fileToUpload = croppedFile || dataUrlToFile(croppedDataUrl, "cover.jpg");
        await handleUploadCover(fileToUpload, previousState);
    };

    const showBookmarks = isOwnProfile && isLoggedIn;

    const isMatchingMyProfile = Boolean(
        myProfileData &&
            user &&
            (!user.id ||
                !myProfileData.id ||
                user.id === myProfileData.id ||
                (user.username && myProfileData.username && user.username === myProfileData.username))
    );
    const remoteProfile = isOwnProfile ? (isMatchingMyProfile ? myProfileData : null) : otherUserProfileData;
    const { identity, setIdentity } = useProfileIdentity({ userId, isOwnProfile, currentAuthor, remoteProfile });

    const profilePageTitle =
        identity.name && identity.name.trim()
            ? identity.name.trim()
            : identity.handle && identity.handle.trim()
            ? identity.handle.trim()
            : isOwnProfile
            ? t("common.viewProfile")
            : t("profile.title");

    useDocumentTitle(profilePageTitle);

    const initialTabState = useMemo(() => parseInitialProfileTab(), []);
    const [activeTab, setActiveTab] = useState<ProfileTab>(initialTabState.tab);
    const [hasExplicitTabSelection, setHasExplicitTabSelection] = useState<boolean>(
        initialTabState.explicit
    );
    const handleSelectTab = (tab: ProfileTab) => {
        setActiveTab(tab);
        setHasExplicitTabSelection(true);
    };
    const [rawAvatarSrc, setRawAvatarSrc] = useState<string | null>(null);
    const [rawCoverSrc, setRawCoverSrc] = useState<string | null>(null);
    const [customBg, setCustomBg] = useState<string>(DEFAULT_COVER);
    const [isBadgeSelectorOpen, setIsBadgeSelectorOpen] = useState(false);
    const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const profileLocation = "";
    const effectiveCover = identity.coverUrl || customBg;

    const isLoading = (isOwnProfile && isMyProfileLoading) || (!isOwnProfile && isOtherProfileLoading);
    const isError =
        userId === "error" ||
        userId === "not-found" ||
        (isOwnProfile && isMyProfileError) ||
        (!isOwnProfile && !isUnauthMeRoute && isOtherProfileError);

    const remoteGear = useMemo(() => {
        const unwrapped = (extractUserProfile(remoteProfile) || remoteProfile) as unknown as Record<string, unknown> | null;
        const raw = unwrapped?.specs || unwrapped?.gear || unwrapped?.hardware;
        return raw && typeof raw === "object" ? (raw as Record<string, string>) : {};
    }, [remoteProfile]);

    const [customGear, setCustomGear] = useState<Record<string, string> | null>(null);
    const gearData = customGear ?? remoteGear;

    const handleGearChange = (key: string, val: string) => {
        setCustomGear((prev) => ({ ...(prev ?? remoteGear), [key]: val }));
    };

    const handleGearRemove = (key: string) => {
        setCustomGear((prev) => {
            const next = { ...(prev ?? remoteGear) };
            delete next[key];
            return next;
        });
    };

    const [hiddenSections, setHiddenSections] = useState<Record<string, boolean>>(() => {
        try {
            const saved = localStorage.getItem(`profile_hidden_sections_${userId || "me"}`);
            return saved ? JSON.parse(saved) : {};
        } catch {
            return {};
        }
    });

    const [isCustomizeMode, setIsCustomizeMode] = useState(false);
    const [snapshotIdentity, setSnapshotIdentity] = useState<ProfileIdentity | null>(null);
    const [snapshotGear, setSnapshotGear] = useState<Record<string, string> | null>(null);
    const [snapshotHiddenSections, setSnapshotHiddenSections] = useState<Record<string, boolean> | null>(null);

    // Reset profile-scoped local UI state whenever switching to a different profile
    const profileScopeKey = `${userId || "me"}::${cleanUsername || ""}`;
    const [prevProfileScopeKey, setPrevProfileScopeKey] = useState(profileScopeKey);
    if (prevProfileScopeKey !== profileScopeKey) {
        setPrevProfileScopeKey(profileScopeKey);
        setCustomGear(null);
        const nextTabState = parseInitialProfileTab();
        setActiveTab(nextTabState.tab);
        setHasExplicitTabSelection(nextTabState.explicit);
        setIsCustomizeMode(false);
        setSnapshotIdentity(null);
        setSnapshotGear(null);
        setSnapshotHiddenSections(null);
        setCustomBg(DEFAULT_COVER);
        setRawAvatarSrc(null);
        setRawCoverSrc(null);
        setIsBadgeSelectorOpen(false);
        setIsLedgerModalOpen(false);
        setIsShareModalOpen(false);
        try {
            const saved = localStorage.getItem(`profile_hidden_sections_${userId || "me"}`);
            setHiddenSections(saved ? JSON.parse(saved) : {});
        } catch {
            setHiddenSections({});
        }
    }

    const bioValidationError = useMemo(() => {
        if (!isCustomizeMode) return null;
        const doc = parseBio(identity.bio);
        const count = getBioCharacterCount(doc);
        if (count > MAX_BIO_CHAR_LIMIT) {
            return t("profile.bio.overLimit", { defaultValue: "Bio vượt quá 300 ký tự" });
        }
        if (count > 0 && count < 3) {
            return t("profile.bio.tooShort", { defaultValue: "Bio tối thiểu 3 ký tự (hoặc xóa trắng)" });
        }
        if (doc.blocks.length > 20) {
            return t("profile.bio.tooManyLines", { defaultValue: "Bio tối đa 20 dòng" });
        }
        return null;
    }, [isCustomizeMode, identity.bio, t]);

    const displayNameError = isCustomizeMode ? getDisplayNameError(identity.name || "") : null;

    useEffect(() => {
        if (!isCustomizeMode) return;
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = "";
        };
        window.addEventListener("beforeunload", handleBeforeUnload);
        return () => window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [isCustomizeMode]);

    const handleStartEditMode = () => {
        setSnapshotIdentity({ ...identity });
        setSnapshotGear({ ...gearData });
        setSnapshotHiddenSections({ ...hiddenSections });
        setIsCustomizeMode(true);
    };

    const closeEditMode = () => {
        setIsCustomizeMode(false);
        setSnapshotIdentity(null);
        setSnapshotGear(null);
        setSnapshotHiddenSections(null);
    };

    const handleSaveEdit = () => {
        if (bioValidationError) {
            triggerToast(false, bioValidationError);
            return;
        }
        if (displayNameError) {
            triggerToast(false, t("profile.displayNameInvalidChars", { defaultValue: "Tên hiển thị phải dài 3-30 ký tự, không dấu và không ký tự đặc biệt." }));
            return;
        }

        try {
            localStorage.setItem(`profile_hidden_sections_${userId || "me"}`, JSON.stringify(hiddenSections));
        } catch {
            // Ignore storage error
        }

        if (isOwnProfile) {
            const payload: UpdateProfileDto = {};

            const trimmedBio = identity.bio !== undefined ? identity.bio.trim() : undefined;
            const originalBio =
                snapshotIdentity?.bio !== undefined
                    ? snapshotIdentity.bio.trim()
                    : (typeof remoteProfile?.bio === "string"
                          ? remoteProfile.bio
                          : remoteProfile?.bio && typeof remoteProfile.bio === "object"
                          ? JSON.stringify(remoteProfile.bio)
                          : ""
                      ).trim();

            if (trimmedBio !== undefined && trimmedBio !== originalBio) {
                const parsedBio = parseBio(trimmedBio);
                const charLen = getBioCharacterCount(parsedBio);
                if (charLen === 0) {
                    payload.bio = null;
                } else {
                    payload.bio = parsedBio as unknown as Record<string, unknown>;
                }
            }

            const trimmedName = identity.name?.trim();
            const originalName = (
                snapshotIdentity?.name ||
                remoteProfile?.name ||
                remoteProfile?.username ||
                currentAuthor ||
                ""
            ).trim();

            if (trimmedName && trimmedName !== originalName) {
                payload.name = trimmedName;
            }

            const rawUsername = identity.username?.trim() || "";
            const nextCleanUsername = rawUsername.replace(/^@+/, "");
            const originalUsername = (snapshotIdentity?.username || remoteProfile?.username || "")
                .trim()
                .replace(/^@+/, "");
            const restoredDisplayUsername = nextCleanUsername
                ? `@${nextCleanUsername}`
                : originalUsername
                ? `@${originalUsername}`
                : rawUsername
                ? `@${rawUsername.replace(/^@+/, "")}`
                : "";

            if (nextCleanUsername && nextCleanUsername !== originalUsername) {
                payload.username = nextCleanUsername;
            }

            if (restoredDisplayUsername && identity.username !== restoredDisplayUsername) {
                setIdentity((prev: ProfileIdentity) => ({
                    ...prev,
                    username: restoredDisplayUsername,
                }));
            }

            if (identity.avatarUrl && identity.avatarUrl !== snapshotIdentity?.avatarUrl) {
                payload.avatarUrl = identity.avatarUrl;
            }
            if (identity.coverUrl && identity.coverUrl !== snapshotIdentity?.coverUrl) {
                payload.coverUrl = identity.coverUrl;
            }
            const normalizedCustomGear = customGear ? sanitizeGearRecord(customGear) : null;
            const normalizedRemoteGear = sanitizeGearRecord(remoteGear);
            if (
                FEATURE_FLAGS.profileGear &&
                normalizedCustomGear &&
                JSON.stringify(normalizedCustomGear) !== JSON.stringify(normalizedRemoteGear)
            ) {
                payload.gear = normalizedCustomGear;
            }

            if (Object.keys(payload).length > 0) {
                updateProfileMutation.mutate(payload, {
                    onSuccess: (updatedProfile) => {
                        if (payload.gear) {
                            setCustomGear(payload.gear);
                        } else if (customGear) {
                            setCustomGear(normalizedCustomGear);
                        }
                        const finalCleanUsername =
                            updatedProfile?.username || (payload.username ? nextCleanUsername : undefined);
                        const finalDisplayUsername = finalCleanUsername
                            ? `@${finalCleanUsername.replace(/^@+/, "")}`
                            : restoredDisplayUsername;
                        if (finalDisplayUsername) {
                            setIdentity((prev: ProfileIdentity) => ({
                                ...prev,
                                username: finalDisplayUsername,
                            }));
                        }
                        updateUser({
                            name: updatedProfile?.name || (payload.name ? identity.name?.trim() : undefined),
                            username: finalCleanUsername,
                            bio:
                                updatedProfile?.bio ??
                                (payload.bio === null
                                    ? ""
                                    : payload.bio !== undefined
                                    ? identity.bio?.trim()
                                    : undefined),
                            avatarUrl: updatedProfile?.avatarUrl,
                        });
                        triggerToast(true);
                        closeEditMode();
                    },
                    onError: (err: unknown) => {
                        const msg =
                            err && typeof err === "object" && "message" in err && typeof (err as { message?: unknown }).message === "string"
                                ? (err as { message: string }).message
                                : undefined;
                        triggerToast(false, msg);
                    },
                });
                return;
            }
            if (customGear) {
                setCustomGear(normalizedCustomGear);
            }
            triggerToast(true);
            closeEditMode();
        } else {
            triggerToast(true);
            closeEditMode();
        }
    };

    const handleDiscardEdit = () => {
        if (snapshotIdentity) setIdentity(snapshotIdentity);
        if (snapshotGear) setCustomGear(snapshotGear);
        if (snapshotHiddenSections) setHiddenSections(snapshotHiddenSections);
        closeEditMode();
    };

    const handleToggleHideSection = (sectionId: string) => {
        setHiddenSections((prev) => {
            const next = { ...prev, [sectionId]: !prev[sectionId] };
            try {
                localStorage.setItem(`profile_hidden_sections_${userId || "me"}`, JSON.stringify(next));
            } catch {
                // Ignore storage error
            }
            return next;
        });
    };

    const handleToggleCustomizeMode = () => {
        if (!isCustomizeMode) handleStartEditMode();
        else handleSaveEdit();
    };

    const switchTabIfNoModal = (tab: ProfileTab) => {
        if (typeof document !== "undefined" && document.querySelector('[role="dialog"]')) return;
        handleSelectTab(tab);
    };

    // Quick tab switching: 1 - 7
    useHotkeys(["1"], () => switchTabIfNoModal("games"));
    useHotkeys(["2"], () => switchTabIfNoModal("posts"));
    useHotkeys(["3"], () => {
        if (isOwnProfile) switchTabIfNoModal("communities");
    });
    useHotkeys(["4"], () => switchTabIfNoModal("friends"));
    useHotkeys(["5"], () => {
        if (FEATURE_FLAGS.profileBadges) switchTabIfNoModal("achievements");
    });
    useHotkeys(["6"], () => {
        if (showBookmarks) switchTabIfNoModal("bookmarks");
    });
    useHotkeys(["7"], () => {
        if (FEATURE_FLAGS.profileGuestbook) switchTabIfNoModal("guestbook");
    });

    const isUuid = (val?: string): boolean =>
        Boolean(val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val));

    const resolvedProfileUserId = isOwnProfile
        ? myProfileData?.id || user?.id
        : otherUserProfileData?.id || remoteProfile?.id;
    const profileUserId = isUuid(resolvedProfileUserId) ? resolvedProfileUserId : undefined;

    const { data: myCredibilityData, isLoading: isMyCredibilityLoading } = useMyCredibilityQuery({
        enabled: isOwnProfile && isLoggedIn,
    });
    const { data: otherCredibilityData, isLoading: isOtherCredibilityLoading } = useUserCredibilityQuery(
        profileUserId,
        { enabled: !isOwnProfile && Boolean(profileUserId) }
    );
    const activeCredibilityData = isOwnProfile ? myCredibilityData : otherCredibilityData;
    const isCredibilityLoading = isOwnProfile ? isMyCredibilityLoading : isOtherCredibilityLoading;

    const { data: userBadgesData, isLoading: isUserBadgesLoading } = useUserBadgesQuery(profileUserId, {
        enabled: FEATURE_FLAGS.profileBadges && Boolean(profileUserId),
    });
    const { data: badgeCatalogData, isLoading: isBadgeCatalogLoading } = useBadgeCatalogQuery({
        enabled: FEATURE_FLAGS.profileBadges,
    });
    const badges = useMemo(
        () =>
            mapCredibilityBadgesToDisplay({
                catalogBadges: badgeCatalogData?.badges,
                userBadges: userBadgesData?.badges,
                t,
                language,
            }),
        [badgeCatalogData, userBadgesData, t, language]
    );
    const heroPinnedBadges = userBadgesData?.pinnedBadges ?? identity.pinnedBadges ?? [];

    const [showReportModal, setShowReportModal] = useState(false);

    const handleOpenReportUser = () => {
        if (!isLoggedIn) {
            navigate({ to: "/auth" });
            return;
        }
        if (!profileUserId) {
            toast.error(t("report.submitFailed", { defaultValue: "Không thể gửi báo cáo. Vui lòng thử lại." }));
            return;
        }
        setShowReportModal(true);
    };

    const { data: remoteUserPostsData, isLoading: isPostsLoading } = usePostsQuery(
        profileUserId ? { authorId: profileUserId } : undefined,
        { enabled: activeTab === "posts" || Boolean(profileUserId) }
    );

    const { data: remoteCommunitiesData, isLoading: isCommunitiesLoading } = useCommunitiesQuery(
        { type: "joined", limit: 50 },
        { enabled: isOwnProfile }
    );

    const allPosts = usePostsStore((state) => state.posts);
    const displayPosts = useMemo(() => {
        const remotePostsList = extractPostList(remoteUserPostsData);
        const mappedRemotePosts = remotePostsList.map((dto) => mapPostDtoToPostData(dto));

        const combinedMap = new Map<string, PostData>();
        mappedRemotePosts.forEach((p) => {
            if (p.id !== undefined && p.id !== null) combinedMap.set(String(p.id), p);
        });
        allPosts.forEach((p) => {
            if (p.id !== undefined && p.id !== null && !combinedMap.has(String(p.id))) {
                combinedMap.set(String(p.id), p);
            }
        });

        const combinedList = Array.from(combinedMap.values());
        return combinedList.filter((p) => {
            const pName = typeof p.author === "string" ? p.author : p.author?.name || p.author?.username || "";
            const pUsername = typeof p.author === "object" ? p.author?.username : "";
            const pId = typeof p.author === "object" ? p.author?.id : "";

            if (isOwnProfile) {
                if (pName === identity.name || pName === "Bạn" || pName === "You" || pName === currentAuthor) return true;
                if (user?.id && pId === user.id) return true;
                if (user?.username && (pUsername === user.username || pName === user.username)) return true;
                return false;
            }

            const targetName = identity.name;
            const targetUsername = cleanUsername || "";

            if (pId && (pId === profileUserId || pId === cleanUsername || pId === userId)) return true;
            if (pName && (pName === targetName || pName === targetUsername)) return true;
            if (pUsername && (pUsername === targetUsername || pUsername === targetName)) return true;
            if (pName && targetName && pName.toLowerCase() === targetName.toLowerCase()) return true;
            if (pUsername && targetUsername && pUsername.toLowerCase() === targetUsername.toLowerCase()) return true;

            return false;
        });
    }, [remoteUserPostsData, allPosts, isOwnProfile, identity.name, currentAuthor, user, cleanUsername, profileUserId, userId]);

    const displayCommunities = useMemo<CommunityDto[]>(() => {
        return extractCommunityList(remoteCommunitiesData);
    }, [remoteCommunitiesData]);

    const rawTargetUserId = isOwnProfile
        ? myProfileData?.id || user?.id
        : otherUserProfileData?.id || remoteProfile?.id;

    const {
        friendsList,
        friendRequestsList,
        outgoingRequestsList,
        blockedUsersList,
        isFriendsLoading,
        isIncomingLoading,
        isOutgoingLoading,
        isBlockedLoading,
        isFriend,
        isPendingOutgoing,
        isPendingIncoming,
        isBlocked,
        isFriendActionLoading,
        handleAddFriend,
        handleUnfriend,
        handleAcceptRequest,
        handleDeclineRequest,
        handleCancelOutgoingRequest,
        handleBlockFriend,
        handleUnblockUser,
    } = useProfileFriendships({
        isLoggedIn,
        currentUserId: user?.id,
        isOwnProfile,
        isFriendsTabActive: activeTab === "friends",
        rawTargetUserId,
        targetUserHandle: identity.handle?.replace(/^@/, "").toLowerCase() || "",
        targetUserName: identity.name.toLowerCase(),
        triggerToast,
    });

    const {
        isGuestbookLoading,
        displayedGuestbookComments,
        newCommentText,
        setNewCommentText,
        isSendingGuestbook,
        deletingCommentId,
        handleAddGuestbook,
        handleDeleteGuestbook,
        toggleLikeComment,
        isLibraryGamesLoading,
        isAddingLibraryGame,
        deletingGameId,
        rawLibraryGames,
        displayedLibraryGames,
        handleSaveLibraryGame,
        handleAddLibraryGame,
        handleDeleteLibraryGame,
    } = useProfileGuestbookAndLibrary({
        rawTargetProfileId: rawTargetUserId,
        currentUserId: user?.id,
        isOwnProfile,
        isLoggedIn,
        isGuestbookTabActive: FEATURE_FLAGS.profileGuestbook && activeTab === "guestbook",
        isGamesOrOverviewTab: true,
        language,
        t,
        triggerToast,
    });

    useSteamCallbackFeedback({
        enabled: isOwnProfile && isLoggedIn && !authLoading,
    });

    const {
        data: profilePassport,
        isLoading: isPassportLoading,
        isError: isPassportError,
    } = useProfilePassportQuery(
        rawTargetUserId,
        Boolean(rawTargetUserId && isUuid(rawTargetUserId))
    );

    const effectiveActiveTab = resolveEffectiveProfileTab({
        activeTab,
        hasExplicitTabSelection,
        isOwnProfile,
        isPassportLoading,
        rawTargetUserId,
        passport: profilePassport,
        profileBadgesEnabled: FEATURE_FLAGS.profileBadges,
        profileGuestbookEnabled: FEATURE_FLAGS.profileGuestbook,
    });

    const { data: mySteamStatus, isLoading: isMySteamStatusLoading } = useMySteamStatusQuery({
        enabled: isOwnProfile && isLoggedIn && effectiveActiveTab === "games",
        includeGames: true,
    });
    const { data: otherSteamStatus, isLoading: isOtherSteamStatusLoading } = useUserSteamLibraryQuery(
        rawTargetUserId,
        {
            enabled:
                !isOwnProfile &&
                Boolean(rawTargetUserId && isUuid(rawTargetUserId)) &&
                effectiveActiveTab === "games" &&
                Boolean(profilePassport?.linked),
        }
    );
    const effectiveSteamStatus = isOwnProfile ? mySteamStatus : otherSteamStatus;
    const isSteamStatusLoading = isOwnProfile ? isMySteamStatusLoading : isOtherSteamStatusLoading;

    const { isLinking: isSteamLinking, startSteamLink } = useSteamLinkAction();
    const refreshSteamMutation = useRefreshSteamStatusMutation();

    const handleLinkSteamFromProfile = () => {
        const pathname = typeof window !== "undefined" ? window.location.pathname : "/profile/me";
        void startSteamLink(buildSteamInitRedirectPath(pathname, "games") ?? "/profile/me?tab=games");
    };

    const handleRefreshSteam = async () => {
        try {
            await refreshSteamMutation.mutateAsync();
            toast.success(
                t("settings.account.steam.refreshSuccess", {
                    defaultValue: "Đã làm mới danh sách game Steam!",
                })
            );
        } catch {
            toast.error(
                t("settings.account.steam.refreshError", {
                    defaultValue: "Không thể làm mới dữ liệu Steam. Vui lòng thử lại.",
                })
            );
        }
    };

    const avatarUrl =
        isOwnProfile && customAvatar
            ? customAvatar
            : identity.avatarUrl || ((identity as unknown as Record<string, unknown>).avatar as string | undefined) || "";

    const shareCardData = useMemo<PassportCardRenderData>(() => {
        const cleanShareUsername = (identity.username || "").replace(/^@+/, "");
        const profileUrl = buildProfileShareUrl(cleanShareUsername, rawTargetUserId);
        return {
            name:
                identity.name ||
                cleanShareUsername ||
                t("profile.defaultGamerName", { defaultValue: "Gamer" }),
            username: cleanShareUsername,
            avatarUrl: avatarUrl || undefined,
            linked: Boolean(profilePassport?.linked),
            isPrivateOrEmpty: Boolean(profilePassport?.isPrivateOrEmpty),
            stats: profilePassport?.stats ?? null,
            topGames: (profilePassport?.topGames ?? []).slice(0, 3).map((game) => ({
                name: game.name,
                playtimeHours: game.playtimeHours,
                achievements: game.achievements,
                totalAchievements: game.totalAchievements,
            })),
            profileUrl,
            labels: {
                verifiedSteam: t("profile.passport.verifiedSteam", {
                    defaultValue: "Verified Steam",
                }),
                hours: t("profile.passport.hoursLabel", {
                    defaultValue: "Total Hours",
                }),
                games: t("profile.passport.gamesLabel", {
                    defaultValue: "Owned Games",
                }),
                achievements: t("profile.passport.achievementsLabel", {
                    defaultValue: "Steam Achievements",
                }),
                topGames: t("profile.share.cardTopGames", {
                    defaultValue: "Top Games",
                }),
                privateSteam: t("profile.share.cardPrivateSteam", {
                    defaultValue:
                        "This Steam library is private, empty, or temporarily unavailable.",
                }),
                unlinkedSubtitle: t("profile.share.cardUnlinkedSubtitle", {
                    defaultValue: "View this gamer profile, posts, and library on Ludon.",
                }),
            },
        };
    }, [identity.name, identity.username, rawTargetUserId, avatarUrl, profilePassport, t]);

    const handleMessageUser = () => {
        const targetId = rawTargetUserId || cleanUsername;
        if (!targetId) return;
        navigate({
            to: "/messages",
            search: { userId: targetId } as Record<string, unknown>,
        });
    };

    if (isLoading) {
        return <ProfileSkeleton />;
    }

    if (isUnauthMeRoute) {
        return (
            <div className="w-full max-w-lg mx-auto my-12">
                <EmptyState
                    icon={<AppIcon icon={Warning} />}
                    title={t("auth.loginRequiredTitle", { defaultValue: "Vui lòng đăng nhập" })}
                    description={t("auth.loginRequiredDesc", {
                        defaultValue: "Bạn cần đăng nhập để xem và tùy chỉnh hồ sơ cá nhân của mình.",
                    })}
                    action={
                        <button
                            type="button"
                            onClick={() => navigate({ to: "/auth" })}
                            className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                            {t("authenticate.loginNow", { defaultValue: "Đăng nhập ngay" })}
                        </button>
                    }
                />
            </div>
        );
    }

    if (isError) {
        return (
            <div className="w-full max-w-lg mx-auto my-12">
                <ErrorState
                    variant="rose"
                    title={t("profile.notFoundTitle", { defaultValue: "Không tìm thấy hồ sơ người dùng" })}
                    message={t("profile.notFoundDesc", {
                        defaultValue: "Hồ sơ người dùng này không tồn tại, đã bị xóa hoặc đường dẫn không chính xác.",
                    })}
                />
            </div>
        );
    }

    return (
        <div className="w-full max-w-7xl mx-auto flex flex-col gap-5 pb-20 animate-fade-in">
            {/* Atmospheric Gamer Hero */}
            <ProfileHero
                coverSrc={effectiveCover}
                avatarUrl={avatarUrl}
                isOwnProfile={isOwnProfile}
                identity={identity}
                originalUsername={snapshotIdentity?.username || remoteProfile?.username || user?.username}
                onIdentityChange={(next) => setIdentity((prev: ProfileIdentity) => ({ ...prev, ...next }))}
                isFriend={isFriend}
                isBlocked={isBlocked}
                isPendingOutgoing={isPendingOutgoing}
                isPendingIncoming={isPendingIncoming}
                isFriendActionLoading={isFriendActionLoading}
                onCancelRequest={handleCancelOutgoingRequest}
                onAcceptRequest={handleAcceptRequest}
                onDeclineRequest={handleDeclineRequest}
                onSelectCoverFile={handleSelectCoverFile}
                onSelectAvatarFile={handleSelectAvatarFile}
                isCustomizeMode={isCustomizeMode}
                onToggleCustomizeMode={handleToggleCustomizeMode}
                isEditMode={isCustomizeMode}
                isSavingEdit={updateProfileMutation.isPending}
                bioError={bioValidationError}
                onStartEditMode={handleStartEditMode}
                onSaveEdit={handleSaveEdit}
                onDiscardEdit={handleDiscardEdit}
                onAddFriend={() => handleAddFriend()}
                onUnfriend={() => handleUnfriend()}
                onBlock={() => handleBlockFriend()}
                onUnblock={() => handleUnblockUser()}
                onMessage={handleMessageUser}
                onOpenShareModal={() => setIsShareModalOpen(true)}
                location={profileLocation}
                joinedDate={
                    identity.createdAt
                        ? new Date(identity.createdAt).toLocaleDateString(
                              language === "vi" ? "vi-VN" : "en-US",
                              { month: "long", year: "numeric" }
                          )
                        : undefined
                }
                dttBalance={activeCredibilityData?.dttBalance ?? identity.dttBalance}
                rankLevel={activeCredibilityData?.currentRank?.rank ?? identity.currentRank}
                pinnedBadges={FEATURE_FLAGS.profileBadges ? heroPinnedBadges : undefined}
                onOpenBadgeSelector={
                    FEATURE_FLAGS.profileBadges && isOwnProfile && profileUserId
                        ? () => setIsBadgeSelectorOpen(true)
                        : undefined
                }
                t={t}
            />

            {/* 2-Column Gamer Dossier Body */}
            <div className="flex flex-col lg:flex-row items-start gap-5 w-full">
                {/* Left Sticky Identity Rail */}
                <div className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4 lg:sticky lg:top-3">
                    <CredibilityProgressCard
                        credibility={activeCredibilityData}
                        isOwnProfile={isOwnProfile}
                        isLoading={isCredibilityLoading}
                        onOpenLedger={isOwnProfile ? () => setIsLedgerModalOpen(true) : undefined}
                        t={t}
                    />
                    <ProfileIdentityRail
                        identity={identity}
                        gearData={gearData}
                        isOwnProfile={isOwnProfile}
                        isCustomizeMode={isCustomizeMode}
                        enableRichBio={FEATURE_FLAGS.profileRichBio}
                        enableGear={FEATURE_FLAGS.profileGear}
                        hiddenSections={hiddenSections}
                        onToggleHideSection={handleToggleHideSection}
                        onGearChange={handleGearChange}
                        onGearRemove={handleGearRemove}
                        onIdentityChange={(next) => setIdentity((prev: ProfileIdentity) => ({ ...prev, ...next }))}
                        t={t}
                    />
                </div>

                {/* Right Content Stage */}
                <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
                    <ProfileTabBar
                        activeTab={effectiveActiveTab}
                        onChange={handleSelectTab}
                        showCommunities={isOwnProfile}
                        showAchievements={FEATURE_FLAGS.profileBadges}
                        showGuestbook={FEATURE_FLAGS.profileGuestbook}
                        showBookmarks={showBookmarks}
                        isOwnProfile={isOwnProfile}
                        isBlocked={isBlocked}
                        onReportUser={handleOpenReportUser}
                        onBlockUser={() => {
                            void handleBlockFriend();
                        }}
                        t={t}
                    />

                    <div key={effectiveActiveTab} className="w-full min-h-[420px] animate-tab-enter">
                        {effectiveActiveTab === "posts" && (
                            <PostsTab posts={displayPosts} isLoading={isPostsLoading} t={t} />
                        )}

                        {effectiveActiveTab === "games" && (
                            <GamesTab
                                games={displayedLibraryGames}
                                rawLibraryGames={rawLibraryGames}
                                isLoading={isLibraryGamesLoading}
                                isOwnProfile={isOwnProfile}
                                currentUserId={user?.id}
                                passport={profilePassport}
                                isPassportLoading={isPassportLoading}
                                isPassportError={isPassportError}
                                steamStatus={effectiveSteamStatus}
                                isSteamLoading={isSteamStatusLoading}
                                isSteamLinking={isSteamLinking}
                                isSteamRefreshing={isOwnProfile ? refreshSteamMutation.isPending : false}
                                onLinkSteam={isOwnProfile ? handleLinkSteamFromProfile : undefined}
                                onRefreshSteam={isOwnProfile ? handleRefreshSteam : undefined}
                                onSaveGame={handleSaveLibraryGame}
                                onAddGame={handleAddLibraryGame}
                                onDeleteGame={handleDeleteLibraryGame}
                                deletingGameId={deletingGameId}
                                isSubmitting={isAddingLibraryGame}
                                t={t}
                            />
                        )}

                        {isOwnProfile && effectiveActiveTab === "communities" && (
                            <CommunitiesTab
                                reputations={COMMUNITY_REPUTATIONS}
                                communities={displayCommunities}
                                isLoading={isCommunitiesLoading}
                                isOwnProfile={isOwnProfile}
                                t={t}
                            />
                        )}

                        {FEATURE_FLAGS.profileBadges && effectiveActiveTab === "achievements" && (
                            <AchievementsTab
                                badges={badges}
                                isLoading={isBadgeCatalogLoading || isUserBadgesLoading}
                                t={t}
                            />
                        )}

                        {effectiveActiveTab === "friends" && (
                            <FriendsTab
                                friends={friendsList}
                                requests={friendRequestsList}
                                outgoingRequests={outgoingRequestsList}
                                blockedUsers={blockedUsersList}
                                currentUserId={user?.id}
                                isActionLoading={isFriendActionLoading}
                                isLoading={
                                    isFriendsLoading || isIncomingLoading || isOutgoingLoading || isBlockedLoading
                                }
                                isOwnProfile={isOwnProfile}
                                onToggleFriend={(friend) => {
                                    if (typeof friend === "object" && friend.isFriend) {
                                        handleUnfriend(friend);
                                    } else {
                                        handleAddFriend(friend);
                                    }
                                }}
                                onBlockFriend={handleBlockFriend}
                                onAcceptRequest={handleAcceptRequest}
                                onDeclineRequest={handleDeclineRequest}
                                onCancelOutgoingRequest={handleCancelOutgoingRequest}
                                onUnblockUser={handleUnblockUser}
                                t={t}
                            />
                        )}

                        {effectiveActiveTab === "bookmarks" && showBookmarks && <BookmarkList />}

                        {FEATURE_FLAGS.profileGuestbook && effectiveActiveTab === "guestbook" && (
                            <GuestbookTab
                                comments={displayedGuestbookComments}
                                newCommentText={newCommentText}
                                onChangeNewComment={setNewCommentText}
                                onSubmit={handleAddGuestbook}
                                onToggleLike={toggleLikeComment}
                                onDeleteComment={handleDeleteGuestbook}
                                deletingCommentId={deletingCommentId}
                                isLoading={isGuestbookLoading}
                                isSubmitting={isSendingGuestbook}
                                isLoggedIn={isLoggedIn}
                                onRequireLogin={() => navigate({ to: "/auth" })}
                                displayName={identity.name}
                                t={t}
                            />
                        )}
                    </div>
                </div>
            </div>

            {/* Modals */}
            {rawCoverSrc && (
                <ImageCropperModal
                    rawImageSrc={rawCoverSrc}
                    onClose={() => setRawCoverSrc(null)}
                    onSave={handleSaveCroppedCover}
                    aspectRatio={4.5}
                    title={t("profile.uploadCover", { defaultValue: "Căn chỉnh ảnh bìa" })}
                    outputWidth={1200}
                />
            )}

            {rawAvatarSrc && (
                <ImageCropperModal
                    rawImageSrc={rawAvatarSrc}
                    onClose={() => setRawAvatarSrc(null)}
                    onSave={handleSaveCroppedAvatar}
                    aspectRatio={1}
                    title={t("profile.changeAvatar", { defaultValue: "Căn chỉnh ảnh đại diện" })}
                    outputWidth={400}
                />
            )}

            {FEATURE_FLAGS.profileBadges && isBadgeSelectorOpen && profileUserId && (
                <BadgeSelectorModal
                    userId={profileUserId}
                    onClose={() => setIsBadgeSelectorOpen(false)}
                    t={t}
                />
            )}
            {isOwnProfile && isLedgerModalOpen && (
                <CredibilityLedgerModal
                    isOpen={isLedgerModalOpen}
                    onClose={() => setIsLedgerModalOpen(false)}
                    t={t}
                />
            )}
            {showReportModal && profileUserId && (
                <ReportModal
                    targetType="user"
                    targetId={profileUserId}
                    author={identity.name || identity.username}
                    onClose={() => setShowReportModal(false)}
                />
            )}
            {isShareModalOpen && (
                <ShareProfileModal
                    isOpen={isShareModalOpen}
                    onClose={() => setIsShareModalOpen(false)}
                    data={shareCardData}
                    t={t}
                />
            )}
        </div>
    );
};
