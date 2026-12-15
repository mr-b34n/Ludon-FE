import { useEffect } from "react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { EmptyState } from "@/shared/components/ui";
import { ChatCircle } from "@phosphor-icons/react";
import { FeedListSkeleton, Post, useFeedNavigationStore, type PostData } from "@/features/post";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

interface PostsTabProps {
    posts: PostData[];
    isLoading?: boolean;
    t: TranslateFn;
}

export const PostsTab = ({ posts, isLoading = false, t }: PostsTabProps) => {
    const registerPostIds = useFeedNavigationStore((state) => state.registerPostIds);

    useEffect(() => {
        if (posts.length > 0) {
            registerPostIds(posts.map((p) => p.id));
        }
    }, [posts, registerPostIds]);

    if (isLoading) {
        return <FeedListSkeleton count={2} />;
    }

    if (posts.length === 0) {
        return (
            <EmptyState
                icon={<AppIcon icon={ChatCircle} />}
                title={t("profile.emptyPosts")}
                description={t("profile.createFirstPost")}
            />
        );
    }

    return (
        <div className="flex flex-col gap-4 animate-fade-in">
            {posts.map((post) => (
                <Post key={post.id} post={post} />
            ))}
        </div>
    );
};
