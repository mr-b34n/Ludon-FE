import { useEffect } from "react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { EmptyState, Skeleton } from "@/shared/components/ui";
import { ChatCircle } from "@phosphor-icons/react";
import { Post, useFeedNavigationStore, type PostData } from "@/features/post";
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
        return (
            <div className="flex flex-col gap-4 animate-fade-in">
                {[1, 2].map((i) => (
                    <div key={i} className="bg-surface rounded-2xl p-5 flex flex-col gap-3.5">
                        <div className="flex items-center gap-3">
                            <Skeleton className="w-10 h-10 rounded-full" />
                            <div className="flex flex-col gap-1.5">
                                <Skeleton className="h-3.5 w-32 rounded-lg" />
                                <Skeleton className="h-3 w-20 rounded-lg" />
                            </div>
                        </div>
                        <Skeleton className="h-4 w-full rounded-lg" />
                        <Skeleton className="h-4 w-4/5 rounded-lg" />
                    </div>
                ))}
            </div>
        );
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
