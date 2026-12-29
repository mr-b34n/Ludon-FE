import { createLazyFileRoute, useCanGoBack, useNavigate, useRouter, Link } from '@tanstack/react-router';
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { ArrowLeft as faArrowLeft, WarningCircle } from "@phosphor-icons/react";
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';
import { Post, PostSkeleton, usePostsStore, useFeedNavigationStore } from '@/features/post';
import { CommentSection } from '@/features/post/components/CommentSection';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { usePostDetailQuery } from '@/shared/api/useQueries';
import { mapPostDtoToPostData } from '@/shared/api';
import { useCallback, useEffect, useMemo } from 'react';
import { useRegisterOverlay } from '@/shared/utils/overlayManager';
import { useTranslation } from '@/shared/hooks/useTranslate';

export const Route = createLazyFileRoute('/_layout/post/$postId')({
    component: PostDetail,
});

function PostDetail() {
    const { t } = useTranslation();

    const { postId } = Route.useParams();
    const navigate = useNavigate();
    const router = useRouter();
    const canGoBack = useCanGoBack();

    const { data: postDto, isLoading: isQueryLoading, error: postError } = usePostDetailQuery(postId);

    const storedPost = usePostsStore((state) =>
        state.posts.find((p) => String(p.id) === String(postId))
    );
    const postOverride = usePostsStore((state) => state.overrides[String(postId)]);
    const addPost = usePostsStore((state) => state.addPost);

    useEffect(() => {
        if (postDto) {
            addPost(mapPostDtoToPostData(postDto));
        }
    }, [postDto, addPost]);

    const post = useMemo(() => {
        if (postDto) {
            const mapped = mapPostDtoToPostData(postDto);
            return postOverride ? { ...mapped, ...postOverride } : mapped;
        }
        if (storedPost && postOverride) {
            return { ...storedPost, ...postOverride };
        }
        return storedPost ?? null;
    }, [postDto, postOverride, storedPost]);

    const postPageTitle = useMemo(() => {
        if (!post) return null;
        if (post.title && post.title.trim()) return post.title.trim();
        if (post.content && post.content.trim()) {
            const clean = post.content.trim().replace(/\s+/g, ' ');
            return clean.length > 50 ? `${clean.slice(0, 50)}...` : clean;
        }
        const authorName = typeof post.author === "string"
            ? post.author
            : (post.author?.name || post.author?.username);
        if (authorName) return `${t('post.postBy', { defaultValue: 'Bài viết của' })} ${authorName}`;
        return t('post.post', { defaultValue: 'Bài viết' });
    }, [post, t]);

    useDocumentTitle(postPageTitle);

    const handleGoBack = useCallback(() => {
        if (postId) {
            sessionStorage.setItem('returning_from_post_id', String(postId));
        }
        if (canGoBack) {
            router.history.back();
        } else {
            navigate({ to: '/' });
        }
    }, [postId, canGoBack, router, navigate]);

    useEffect(() => {
        useFeedNavigationStore.getState().setFocusedPostId(postId);
        return () => {
            const current = useFeedNavigationStore.getState().focusedPostId;
            if (String(current) === String(postId)) {
                useFeedNavigationStore.getState().setFocusedPostId(null);
            }
        };
    }, [postId]);

    useRegisterOverlay({
        id: `post-detail-${postId}`,
        isOpen: true,
        onClose: handleGoBack,
        priority: 5,
    });

    const handlePostDeleted = useCallback(() => {
        navigate({ to: '/' });
    }, [navigate]);

    const backHeader = (
        <div className="w-full flex items-center gap-3">
            <button
                type="button"
                onClick={handleGoBack}
                className="
                    w-9 h-9 flex items-center justify-center rounded-xl
                    bg-surface hover:bg-surface-hover text-text-muted hover:text-text
                    transition-colors cursor-pointer shadow-xs
                    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70
                "
                title={t('common.back', { defaultValue: 'Quay lại' })}
                aria-label={t('common.back', { defaultValue: 'Quay lại' })}
            >
                <FontAwesomeIcon icon={faArrowLeft} className="text-sm" />
            </button>
            <span className="text-sm font-bold text-text-muted tracking-wide uppercase">
                {t('post.post', { defaultValue: 'Bài viết' })}
            </span>
        </div>
    );

    if (isQueryLoading && !post) {
        return (
            <div className="flex-1 min-w-0">
                <div className="w-full max-w-3xl mx-auto flex flex-col gap-4 pb-12 animate-fade-in">
                    {backHeader}
                    <PostSkeleton />
                </div>
            </div>
        );
    }

    if (!post) {
        const isForbidden = (postError as { status?: number } | null)?.status === 403;
        return (
            <div className="flex-1 min-w-0">
                <div className="w-full max-w-3xl mx-auto flex flex-col gap-4 pb-12 animate-fade-in">
                    {backHeader}
                    <EmptyState
                        className="py-16"
                        icon={<FontAwesomeIcon icon={WarningCircle} />}
                        title={
                            isForbidden
                                ? t('post.privateDenied')
                                : t('post.notFound', { defaultValue: 'Không tìm thấy bài viết' })
                        }
                        action={
                            <Link
                                to="/"
                                className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2 text-xs font-bold text-white hover:bg-primary-hover transition-colors"
                            >
                                {t('common.home', { defaultValue: 'Trang chủ' })}
                            </Link>
                        }
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="flex-1 min-w-0">
            <div className="w-full max-w-3xl mx-auto flex flex-col gap-4 pb-12 animate-fade-in">
                {backHeader}

                <div className="w-full">
                    <Post
                        post={post}
                        isDetailView
                        onDelete={handlePostDeleted}
                    />
                </div>

                <CommentSection
                    postId={postId}
                    allowComments={post.allowComments !== false && !post.locked}
                />
            </div>
        </div>
    );
}
