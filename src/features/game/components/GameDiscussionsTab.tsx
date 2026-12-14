import React from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { ArrowRight as faArrowRight, Plus as faPlus, Chats as faComments } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { EmptyState, ErrorState, Skeleton } from "@/shared/components/ui";
import { Post, type PostData } from "@/features/post";
import { type GameData } from "../types";

interface GameDiscussionsTabProps {
    game: GameData;
    posts: PostData[];
    communityId?: string | number | null;
    isLoading?: boolean;
    isError?: boolean;
    onRetry?: () => void;
    onCreatePost?: () => void;
    onViewCommunityFeed?: () => void;
}

export const GameDiscussionsTab: React.FC<GameDiscussionsTabProps> = ({
    game,
    posts,
    communityId,
    isLoading = false,
    isError = false,
    onRetry,
    onCreatePost,
    onViewCommunityFeed,
}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();

    const targetCommId = communityId || game.communityId;

    const handleNewPostClick = () => {
        if (onCreatePost) {
            onCreatePost();
            return;
        }
        if (targetCommId) {
            navigate({ to: "/community/$communityId", params: { communityId: String(targetCommId) } });
        }
    };

    return (
        <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-2">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-text">
                        {t("game.communityDiscussionsTitle")}
                    </h2>
                    <p className="text-xs text-text-muted mt-0.5">
                        {t("game.communityDiscussionsSub", { name: game.name })}
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {(onCreatePost || targetCommId) && (
                        <button
                            type="button"
                            onClick={handleNewPostClick}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary-hover transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                            <FontAwesomeIcon icon={faPlus} className="text-[11px]" />
                            <span>{t("game.createPost")}</span>
                        </button>
                    )}

                    {targetCommId && onViewCommunityFeed && (
                        <button
                            type="button"
                            onClick={onViewCommunityFeed}
                            className="text-xs font-semibold text-primary hover:text-primary-hover transition-colors inline-flex items-center gap-1.5 cursor-pointer px-3 py-1.5 rounded-lg hover:bg-surface/50"
                        >
                            <span>{t("game.communityHub")}</span>
                            <FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
                        </button>
                    )}
                </div>
            </div>

            {/* Posts list */}
            {isLoading && posts.length === 0 ? (
                <div className="flex flex-col gap-4">
                    {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-32 rounded-xl border border-border/10" />
                    ))}
                </div>
            ) : isError && posts.length === 0 ? (
                <ErrorState
                    variant="dashed"
                    message={t("game.myGames.loadErrorTitle")}
                    onRetry={onRetry}
                    retryLabel={t("game.myGames.retry")}
                />
            ) : posts.length > 0 ? (
                <div className="flex flex-col">
                    {posts.map((post, index) => (
                        <div key={post.id} className="flex flex-col">
                            {index > 0 && <div className="w-full h-px bg-divider-primary my-1" />}
                            <Post post={post} />
                        </div>
                    ))}
                </div>
            ) : (
                <EmptyState
                    variant="dashed"
                    icon={<FontAwesomeIcon icon={faComments} />}
                    iconClassName="w-12 h-12 rounded-full bg-surface/50 border border-border/30 text-text-muted text-lg"
                    title={t("game.noDiscussionsTitle")}
                    description={t("game.noDiscussionsDesc")}
                    action={
                        (onCreatePost || targetCommId) ? (
                            <button
                                type="button"
                                onClick={handleNewPostClick}
                                className="mt-1 px-4 py-2 rounded-xl font-semibold bg-primary text-white hover:bg-primary-hover transition-all text-xs cursor-pointer inline-flex items-center gap-1.5 shadow-sm active:scale-98"
                            >
                                <FontAwesomeIcon icon={faPlus} />
                                <span>{t("game.postInCommunity")}</span>
                            </button>
                        ) : undefined
                    }
                />
            )}
        </div>
    );
};
