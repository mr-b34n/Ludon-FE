import { useNavigate, useLocation } from "@tanstack/react-router";
import { useHotkeys, useSequenceHotkeys, isInputElement } from "./useHotkeys";
import { useShortcutsStore } from "../store/useShortcutsStore";
import { ENABLE_LANGUAGE_SWITCH, useThemeStore } from "../store/useThemeStore";
import { useCreatePostModalStore } from "@/features/feed/store/useCreatePostModalStore";
import { useNotificationStore } from "@/features/notification/store/useNotificationStore";
import { notificationApi } from "@/features/notification/api/notificationApi";
import { useFeedNavigationStore } from "@/features/post/store/useFeedNavigationStore";
import { useAuthStore } from "@/features/auth";
import { translate } from "../hooks/useTranslate";
import { usersApi } from "@/shared/api";
import { overlayManager } from "../utils/overlayManager";

export function useGlobalShortcuts() {
    const navigate = useNavigate();
    const { pathname } = useLocation();

    const isBlockingModalOpen = () => (overlayManager.getTopOverlay()?.priority ?? 0) >= 90;

    // 1. Cheatsheet modal: ? or \
    useHotkeys(["\\"], (e) => {
        if (isBlockingModalOpen()) return;
        e.preventDefault();
        useShortcutsStore.getState().toggleCheatsheet();
    });
    useHotkeys(["?"], (e) => {
        if (isBlockingModalOpen()) return;
        e.preventDefault();
        useShortcutsStore.getState().toggleCheatsheet();
    });

    // 2. Quick Search: /
    useHotkeys(["/"], (e) => {
        if ((overlayManager.getTopOverlay()?.priority ?? 0) >= 80) return;
        const searchInput = document.getElementById("global-search-input") as HTMLInputElement | null;
        if (searchInput && searchInput.offsetParent !== null) {
            e.preventDefault();
            e.stopPropagation();
            searchInput.focus();
            searchInput.select();
            return;
        }
        const mobileSearchBtn = document.getElementById("mobile-search-trigger") as HTMLButtonElement | null;
        if (mobileSearchBtn && mobileSearchBtn.offsetParent !== null) {
            e.preventDefault();
            e.stopPropagation();
            mobileSearchBtn.click();
        }
    }, { preventDefault: false, stopPropagation: false });

    // 3. Create Post: Mod + K
    useHotkeys(["Mod", "k"], (e) => {
        const { user, requireVerifiedEmail } = useAuthStore.getState();
        if (!user) return;
        e.preventDefault();
        if (!requireVerifiedEmail(translate("feed.actionCreatePost"))) return;
        let targetCommId: string | undefined;
        if (pathname.startsWith("/community/")) {
            const parts = pathname.split("/");
            if (parts[2]) targetCommId = parts[2];
        }
        useCreatePostModalStore.getState().openCreatePost(targetCommId);
    }, { ignoreInput: true });

    // 4. Toggle Dark/Light Theme: Alt + T (WCAG 2.1.4 modifier required)
    useHotkeys(["Alt", "t"], (e) => {
        if (isBlockingModalOpen()) return;
        e.preventDefault();
        const themeStore = useThemeStore.getState();
        themeStore.toggleTheme();
        if (useAuthStore.getState().user) {
            const nextMode = useThemeStore.getState().mode;
            void usersApi
                .updateSettings({ theme: nextMode === "auto" ? "system" : nextMode })
                .catch(() => {});
        }
    });

    // 5. Toggle Language: Alt + L (WCAG 2.1.4 modifier required)
    useHotkeys(["Alt", "l"], (e) => {
        if (!ENABLE_LANGUAGE_SWITCH || isBlockingModalOpen()) return;
        e.preventDefault();
        useThemeStore.getState().toggleLanguage();
        if (useAuthStore.getState().user) {
            void usersApi
                .updateSettings({ language: useThemeStore.getState().language })
                .catch(() => {});
        }
    });

    // 6. Mark all notifications as read: Shift + M
    useHotkeys(["Shift", "m"], () => {
        if (isBlockingModalOpen()) return;
        const user = useAuthStore.getState().user;
        if (!user) return;
        void notificationApi.markAllAsRead(user.id);
    });

    // 7. Global Esc Handler: LIFO overlay stack manager
    useHotkeys(["Escape"], (e) => {
        const top = overlayManager.getTopOverlay();
        const topPriority = top?.priority ?? 0;

        if (isInputElement(e.target)) {
            if (top && topPriority >= 50) {
                const handled = overlayManager.handleEscape();
                if (handled) {
                    e.preventDefault();
                    e.stopPropagation();
                }
            } else if (e.target instanceof HTMLElement) {
                e.target.blur();
            }
            return;
        }

        const handled = overlayManager.handleEscape();
        if (handled) {
            e.preventDefault();
            e.stopPropagation();
        }
    }, { ignoreInput: false, preventDefault: false });

    // 8. Go-To sequences: G then [F, C, G, B, P, N, A]
    useSequenceHotkeys("g", {
        f: () => {
            navigate({ to: "/" });
        },
        c: () => {
            navigate({ to: "/community" });
        },
        g: () => {
            navigate({ to: "/game" });
        },
        b: () => {
            if (!useAuthStore.getState().user) {
                navigate({ to: "/auth" });
                return;
            }
            navigate({ to: "/profile/$userId", params: { userId: "me" }, search: { tab: "bookmarks" } as Record<string, unknown> });
        },
        p: () => {
            if (!useAuthStore.getState().user) {
                navigate({ to: "/auth" });
                return;
            }
            navigate({ to: "/profile/$userId", params: { userId: "me" } });
        },
        n: () => {
            if (!useAuthStore.getState().user) return;
            useNotificationStore.getState().toggleOpen?.();
        },
        a: () => {
            if (!useAuthStore.getState().user) {
                navigate({ to: "/auth" });
                return;
            }
            navigate({ to: "/settings", search: { tab: "account" } });
        },
    }, 600, () => !isBlockingModalOpen());

    const isModalOpen = () => (overlayManager.getTopOverlay()?.priority ?? 0) >= 50;
    const isDetailRoute =
        pathname.startsWith("/post/") ||
        (pathname.startsWith("/game/") && pathname !== "/game");
    const hasVisibleFocusedPost = () => {
        const focusedId = useFeedNavigationStore.getState().focusedPostId;
        if (focusedId === null || typeof document === "undefined") return false;
        return Boolean(document.getElementById(`post-article-${focusedId}`));
    };

    // 9. Feed & Post keyboard shortcuts:
    // J / K : Next / Prev post
    useHotkeys(["j"], () => {
        if (isModalOpen() || isDetailRoute) return;
        useFeedNavigationStore.getState().focusNext();
    });
    useHotkeys(["k"], () => {
        if (isModalOpen() || isDetailRoute) return;
        useFeedNavigationStore.getState().focusPrev();
    });

    // A / Z: Upvote / Downvote focused post (leave ArrowUp / ArrowDown free for normal scrolling)
    useHotkeys(["a"], () => {
        if (isModalOpen() || !hasVisibleFocusedPost()) return;
        useFeedNavigationStore.getState().triggerUpvote();
    });

    useHotkeys(["z"], () => {
        if (isModalOpen() || !hasVisibleFocusedPost()) return;
        useFeedNavigationStore.getState().triggerDownvote();
    });

    // P: Pin / Unpin focused post (if author or admin)
    useHotkeys(["p"], () => {
        if (isModalOpen() || !hasVisibleFocusedPost()) return;
        useFeedNavigationStore.getState().triggerPin();
    });

    // B: Bookmark focused post
    useHotkeys(["b"], () => {
        if (isModalOpen() || !hasVisibleFocusedPost()) return;
        useFeedNavigationStore.getState().triggerBookmark();
    });
}
