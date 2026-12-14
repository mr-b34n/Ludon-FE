import { useState, useEffect, useMemo } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { BookmarkSimple as faBookmark, BookmarkSimple as faBookmarkSolid } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useAuthStore } from "@/features/auth";

import { Post, usePostsStore, useFeedNavigationStore, type PostData } from "@/features/post";
import { useBookmarksStore } from "../store/useBookmarkStore";
import { EmptyState, Pagination, Spinner } from "@/shared/components/ui";
import { useBookmarksQuery, useDeleteBookmarkMutation } from "@/shared/api/useQueries";
import { mapPostDtoToPostData, type PostDto } from "@/shared/api";

interface BookmarkListProps {
    showHeader?: boolean;
}

export const BookmarkList = ({ showHeader = false }: BookmarkListProps) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const isLoggedIn = !!user;

    const posts = usePostsStore((state) => state.posts);
    const updatePost = usePostsStore((state) => state.updatePost);
    const deletePost = usePostsStore((state) => state.deletePost);

    const bookmarkedIds = useBookmarksStore((state) => state.bookmarkedIds);
    const removeBookmark = useBookmarksStore((state) => state.removeBookmark);
    const setBookmarkedIds = useBookmarksStore((state) => state.setBookmarkedIds);

    // Query bookmarks from backend API
    const { data: bookmarksData, isLoading: isBookmarksLoading } = useBookmarksQuery({ targetType: "post" }, isLoggedIn);
    const deleteBookmarkMutation = useDeleteBookmarkMutation();

    const hasSyncedBookmarks = Boolean(bookmarksData && Array.isArray(bookmarksData));

    // Sync store with backend bookmarks data
    useEffect(() => {
        if (bookmarksData && Array.isArray(bookmarksData)) {
            const ids = bookmarksData.map((b) => b.targetId);
            setBookmarkedIds(ids);
        }
    }, [bookmarksData, setBookmarkedIds]);

    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 4;

    const handleEditPost = (id: string | number, data: Partial<PostData>) => {
        updatePost(id, {
            ...data,
            ...(data.title !== undefined
                ? { title: data.title || (data.content ? data.content.slice(0, 80) + (data.content.length > 80 ? "..." : "") : "") }
                : {}),
        });
    };

    const handleUnfollowAuthor = () => {};

    const handleRemoveBookmark = async (id: string | number) => {
        removeBookmark(id);
        try {
            await deleteBookmarkMutation.mutateAsync({
                targetType: "post",
                targetId: String(id),
            });
        } catch (err) {
            console.warn("Failed to remove bookmark on backend:", err);
        }
    };

    // Combine posts from bookmarksData (if target is populated) and local posts store
    const bookmarkedPosts = useMemo<PostData[]>(() => {
        const postMap = new Map<string, PostData>();

        posts.forEach((p) => {
            postMap.set(String(p.id), p);
        });

        if (bookmarksData && Array.isArray(bookmarksData)) {
            bookmarksData.forEach((b) => {
                if (b.target && typeof b.target === "object" && ("title" in b.target || "content" in b.target)) {
                    const mapped = mapPostDtoToPostData(b.target as PostDto);
                    postMap.set(String(mapped.id), mapped);
                }
            });
        }

        const liveBookmarkedSet = new Set(bookmarkedIds.map((id) => String(id)));
        const activeIds =
            bookmarksData && Array.isArray(bookmarksData)
                ? bookmarksData
                      .map((b) => String(b.targetId))
                      .filter((id) => !hasSyncedBookmarks || liveBookmarkedSet.has(id))
                : bookmarkedIds.map((id) => String(id));

        return activeIds
            .map((id) => postMap.get(id))
            .filter((item): item is PostData => Boolean(item));
    }, [bookmarksData, bookmarkedIds, hasSyncedBookmarks, posts]);

    const totalPages = Math.ceil(bookmarkedPosts.length / ITEMS_PER_PAGE);
    const safeCurrentPage = totalPages > 0 ? Math.min(currentPage, totalPages) : 1;
    const paginatedPosts = bookmarkedPosts.slice(
        (safeCurrentPage - 1) * ITEMS_PER_PAGE,
        safeCurrentPage * ITEMS_PER_PAGE
    );

    const registerPostIds = useFeedNavigationStore((state) => state.registerPostIds);
    useEffect(() => {
        if (paginatedPosts.length > 0) {
            registerPostIds(paginatedPosts.map((p) => p.id));
        }
    }, [paginatedPosts, registerPostIds]);

    if (!isLoggedIn) {
        return (
            <EmptyState
                icon={<FontAwesomeIcon icon={faBookmark} />}
                iconClassName="bg-surface-inner text-text-faint"
                title={t("bookmark.emptyTitle")}
                description={t("bookmark.loginRequiredDesc", { defaultValue: "Vui lòng đăng nhập để xem danh sách bài viết bạn đã đánh dấu và đồng bộ trên mọi thiết bị." })}
                className="bg-surface/90 border border-border"
                action={
                    <button
                        type="button"
                        onClick={() => navigate({ to: "/auth" })}
                        className="mt-1 px-5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs transition-colors cursor-pointer"
                    >
                        {t("authenticate.loginNow", { defaultValue: "Đăng nhập ngay" })}
                    </button>
                }
            />
        );
    }

    if (isBookmarksLoading) {
        return (
            <div className="w-full flex flex-col items-center justify-center gap-3 p-12 bg-surface/90 border border-border rounded-2xl text-center">
                <Spinner size="md" className="text-primary" />
                <p className="text-text-muted text-xs">{t("bookmark.loading", { defaultValue: "Đang tải danh sách dấu trang..." })}</p>
            </div>
        );
    }

    return (
        <div className="w-full flex flex-col gap-3">
            {showHeader && (
                <div className="bg-surface/90 border border-border rounded-2xl p-5 flex items-center justify-between shadow-xs">
                    <div>
                        <h1 className="text-lg font-bold text-text flex items-center gap-2">
                            <FontAwesomeIcon icon={faBookmarkSolid} className="text-primary" />
                            {t("bookmark.title")}
                        </h1>
                        <p className="text-xs text-text-muted mt-1">{t("bookmark.subtitle")}</p>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-surface-raised border border-border text-text-muted">
                        {bookmarkedPosts.length} {t("bookmark.savedLabel", { defaultValue: "đã lưu" })}
                    </span>
                </div>
            )}

            {bookmarkedPosts.length > 0 ? (
                <>
                    <div className="flex flex-col">
                        {paginatedPosts.map((post, index) => (
                            <div key={post.id} className="flex flex-col">
                                {index > 0 && <div className="w-full h-px bg-divider-primary my-1" />}
                                <Post
                                    post={post}
                                    onDelete={(id) => {
                                        deletePost(id);
                                        handleRemoveBookmark(id);
                                    }}
                                    onEdit={handleEditPost}
                                    onUnfollowAuthor={handleUnfollowAuthor}
                                />
                            </div>
                        ))}
                    </div>

                    {totalPages > 1 && (
                        <Pagination
                            currentPage={safeCurrentPage}
                            totalPages={totalPages}
                            onPageChange={setCurrentPage}
                            totalItems={bookmarkedPosts.length}
                            itemsPerPage={ITEMS_PER_PAGE}
                        />
                    )}
                </>
            ) : (
                <EmptyState
                    icon={<FontAwesomeIcon icon={faBookmark} />}
                    iconClassName="bg-surface-inner text-text-faint"
                    title={t("bookmark.emptyTitle")}
                    description={t("bookmark.emptyDesc")}
                    className="bg-surface/90 backdrop-blur-md border border-border p-10"
                />
            )}
        </div>
    );
};