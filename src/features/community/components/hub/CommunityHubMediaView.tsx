import { useTranslation } from "@/shared/hooks/useTranslate";
import { useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { EmptyState } from "@/shared/components/ui";
import { Lightbox } from "@/shared/components/ui/Lightbox";
import { Chat as faComment, ArrowUp as faArrowUp, ArrowDown as faArrowDown, ArrowsOut as faExpand, ImageBroken as faImageBroken } from "@phosphor-icons/react";
import { useAuthStore } from "@/features/auth";
import { useVotePostMutation, useDeleteVotePostMutation } from "@/shared/api/useQueries";
import { toast } from "@/shared/store/useToastStore";
import { useQueryClient } from "@tanstack/react-query";

export interface MediaItem {
    id: string;
    postId?: string;
    title: string;
    imageUrl: string;
    authorName: string;
    authorHandle: string;
    likesCount: number;
    repliesCount: number;
}

interface CommunityHubMediaViewProps {
    communityName: string;
    mediaItems: MediaItem[];
    onItemClick?: (id: string) => void;
}

export const CommunityHubMediaView = ({
    communityName,
    mediaItems,
    onItemClick,
}: CommunityHubMediaViewProps) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);
    const voteMutation = useVotePostMutation();
    const deleteVoteMutation = useDeleteVotePostMutation();

    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
    const [likes, setLikes] = useState<Record<string, { count: number; liked: boolean }>>({});
    const [downvotes, setDownvotes] = useState<Record<string, boolean>>({});

    const handleLike = async (e: React.MouseEvent, item: MediaItem) => {
        e.stopPropagation();
        if (!requireVerifiedEmail(t("post.verifyEmailVote", { defaultValue: "thả cảm xúc bài viết" }))) return;
        const key = item.postId || item.id;
        const prevLike = likes[key] || { count: item.likesCount, liked: false };
        const prevDownvote = Boolean(downvotes[key]);
        const nextLiked = !prevLike.liked;

        setLikes((prev) => ({
            ...prev,
            [key]: {
                count: nextLiked ? prevLike.count + 1 : Math.max(0, prevLike.count - 1),
                liked: nextLiked,
            },
        }));
        if (prevDownvote) {
            setDownvotes((prev) => ({ ...prev, [key]: false }));
        }

        if (item.postId) {
            try {
                if (nextLiked) {
                    await voteMutation.mutateAsync({ postId: item.postId, voteType: 1 });
                } else {
                    await deleteVoteMutation.mutateAsync(item.postId);
                }
                void queryClient.invalidateQueries({ queryKey: ["posts"] });
            } catch {
                setLikes((prev) => ({ ...prev, [key]: prevLike }));
                setDownvotes((prev) => ({ ...prev, [key]: prevDownvote }));
                toast.error(t("common.actionFailed", { defaultValue: "Thao tác thất bại, vui lòng thử lại." }));
            }
        }
    };

    const handleDownvote = async (e: React.MouseEvent, item: MediaItem) => {
        e.stopPropagation();
        if (!requireVerifiedEmail(t("post.verifyEmailVote", { defaultValue: "thả cảm xúc bài viết" }))) return;
        const key = item.postId || item.id;
        const prevLike = likes[key] || { count: item.likesCount, liked: false };
        const prevDownvote = Boolean(downvotes[key]);
        const nextDownvote = !prevDownvote;

        setDownvotes((prev) => ({ ...prev, [key]: nextDownvote }));
        if (prevLike.liked) {
            setLikes((prev) => ({
                ...prev,
                [key]: {
                    count: Math.max(0, prevLike.count - 1),
                    liked: false,
                },
            }));
        }

        if (item.postId) {
            try {
                if (nextDownvote) {
                    await voteMutation.mutateAsync({ postId: item.postId, voteType: -1 });
                } else {
                    await deleteVoteMutation.mutateAsync(item.postId);
                }
                void queryClient.invalidateQueries({ queryKey: ["posts"] });
            } catch {
                setLikes((prev) => ({ ...prev, [key]: prevLike }));
                setDownvotes((prev) => ({ ...prev, [key]: prevDownvote }));
                toast.error(t("common.actionFailed", { defaultValue: "Thao tác thất bại, vui lòng thử lại." }));
            }
        }
    };

    return (
        <div className="w-full flex flex-col gap-4 select-none">
            <div className="flex items-center justify-between border-b border-divider-primary/60 pb-3">
                <div>
                    <h2 className="font-extrabold text-sm text-text uppercase tracking-tight">
                        {t("hub.mediaShowcaseTitle", { name: communityName })}
                    </h2>
                    <p className="text-xs text-text-muted">
                        {t('hub.communityhubmediaview_28')}
                    </p>
                </div>
                <span className="text-xs font-mono font-bold text-text-muted">
                    {mediaItems.length} {t('hub.communityhubmediaview_29')}
                </span>
            </div>

            {mediaItems.length === 0 ? (
                <EmptyState
                    variant="dashed"
                    title={t('hub.communityhubmediaview_30')}
                />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {mediaItems.map((item, idx) => {
                        const voteKey = item.postId || item.id;
                        const likeState = likes[voteKey] || { count: item.likesCount, liked: false };
                        const hasImgError = failedImages[item.id];
                        return (
                            <div
                                key={item.id}
                                onClick={() => setSelectedIndex(idx)}
                                className="group relative rounded-[4px] overflow-hidden bg-surface-inner border border-divider-primary/60 hover:border-primary/50 transition-all cursor-pointer flex flex-col"
                            >
                                <div className="relative aspect-video w-full overflow-hidden bg-black/40 flex items-center justify-center">
                                    {!hasImgError ? (
                                        <img
                                            src={item.imageUrl}
                                            alt={item.title}
                                            onError={() => setFailedImages((prev) => ({ ...prev, [item.id]: true }))}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                    ) : (
                                        <FontAwesomeIcon icon={faImageBroken} className="text-xl text-text-faint/50" />
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2.5 justify-between text-white">
                                        <span className="text-xs font-bold truncate pr-2">{item.title}</span>
                                        <FontAwesomeIcon icon={faExpand} className="text-xs shrink-0" />
                                    </div>
                                </div>

                                <div className="p-2.5 flex items-center justify-between text-xs bg-surface/90">
                                    <span className="font-semibold text-text truncate max-w-[60%]">{item.authorHandle}</span>
                                    <div className="flex items-center gap-3 text-text-muted">
                                        <button
                                            type="button"
                                            onClick={(e) => void handleLike(e, item)}
                                            className={`flex items-center gap-1 cursor-pointer transition-colors ${likeState.liked ? "text-primary font-bold" : "hover:text-primary"}`}
                                            title={t("post.upvote")}
                                        >
                                            <FontAwesomeIcon icon={faArrowUp} className="text-[10px]" />
                                            <span className="font-mono text-[10px]">{likeState.count}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => void handleDownvote(e, item)}
                                            className={`flex items-center cursor-pointer transition-colors ${downvotes[voteKey] ? "text-rose-500 font-bold" : "hover:text-rose-500"}`}
                                            title={t("post.downvote")}
                                        >
                                            <FontAwesomeIcon icon={faArrowDown} className="text-[10px]" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (item.postId && onItemClick) onItemClick(item.postId);
                                            }}
                                            className="flex items-center gap-1 hover:text-text cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faComment} className="text-[10px]" />
                                            <span className="font-mono text-[10px]">{item.repliesCount}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Shared Lightbox */}
            {selectedIndex !== null && (
                <Lightbox
                    images={mediaItems.map((item) => item.imageUrl)}
                    initialIndex={selectedIndex}
                    onClose={() => setSelectedIndex(null)}
                />
            )}
        </div>
    );
};
