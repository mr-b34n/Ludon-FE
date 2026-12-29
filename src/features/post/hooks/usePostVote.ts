import React, { useCallback, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { translate } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { usePostsStore } from "../store/usePostsStore";
import { usePostVoteInteraction } from "../api/interaction-api";
import { getVoteErrorMessage } from "../helpers/voteFeedback";
import { type PostData } from "../types";

export interface UsePostVoteOptions {
    post: PostData;
}

export function usePostVote({ post }: UsePostVoteOptions) {
    const navigate = useNavigate();
    const user = useAuthStore((state) => state.user);
    const isLoggedIn = !!user;
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);
    const voteMutation = usePostVoteInteraction(post.id);

    const [localVoteOverride, setLocalVoteOverride] = useState<{
        postId: string | number;
        voteType: number;
        upvotes: number;
        downvotes: number;
    } | null>(null);

    const hasLocalOverride = Boolean(localVoteOverride && String(localVoteOverride.postId) === String(post.id));
    const currentVoteType = hasLocalOverride ? localVoteOverride!.voteType : (post.currentUserVoteType ?? 0);
    const upvoteCount = hasLocalOverride ? localVoteOverride!.upvotes : (post.upvotes ?? post.likes ?? 0);
    const downvoteCount = hasLocalOverride ? localVoteOverride!.downvotes : (post.downvotes ?? 0);

    const isLiked = currentVoteType === 1;
    const isDownvoted = currentVoteType === -1;
    const score = upvoteCount - downvoteCount;
    const isVotingRef = useRef(false);

    const applyVote = useCallback(async (targetVote: 1 | -1, e: React.MouseEvent) => {
        e.stopPropagation();
        if (isVotingRef.current) return;
        if (!isLoggedIn) {
            navigate({ to: "/auth" });
            return;
        }
        const actionKey = targetVote === 1 ? "post.actionUpvote" : "post.actionDownvote";
        if (!requireVerifiedEmail(translate(actionKey))) return;

        isVotingRef.current = true;

        const prevState = {
            voteType: currentVoteType,
            upvotes: upvoteCount,
            downvotes: downvoteCount,
        };

        const isSameVote = currentVoteType === targetVote;
        const nextVoteType = isSameVote ? 0 : targetVote;

        let nextUp = upvoteCount;
        let nextDown = downvoteCount;

        if (targetVote === 1) {
            if (isLiked) {
                nextUp = Math.max(0, upvoteCount - 1);
            } else {
                nextUp = upvoteCount + 1;
                if (isDownvoted) nextDown = Math.max(0, downvoteCount - 1);
            }
        } else {
            if (isDownvoted) {
                nextDown = Math.max(0, downvoteCount - 1);
            } else {
                nextDown = downvoteCount + 1;
                if (isLiked) nextUp = Math.max(0, upvoteCount - 1);
            }
        }

        setLocalVoteOverride({
            postId: post.id,
            voteType: nextVoteType,
            upvotes: nextUp,
            downvotes: nextDown,
        });

        usePostsStore.getState().updatePost(post.id, {
            upvotes: nextUp,
            downvotes: nextDown,
            likes: nextUp,
            score: nextUp - nextDown,
            currentUserVoteType: nextVoteType,
        });

        try {
            await voteMutation.mutateAsync(isSameVote ? null : targetVote);
        } catch (err) {
            setLocalVoteOverride({
                postId: post.id,
                voteType: prevState.voteType,
                upvotes: prevState.upvotes,
                downvotes: prevState.downvotes,
            });
            usePostsStore.getState().updatePost(post.id, {
                upvotes: prevState.upvotes,
                downvotes: prevState.downvotes,
                likes: prevState.upvotes,
                score: prevState.upvotes - prevState.downvotes,
                currentUserVoteType: prevState.voteType,
            });
            toast.error(getVoteErrorMessage(err, translate, "post.voteFailed"));
        } finally {
            isVotingRef.current = false;
        }
    }, [
        isLoggedIn,
        navigate,
        requireVerifiedEmail,
        currentVoteType,
        upvoteCount,
        downvoteCount,
        isLiked,
        isDownvoted,
        post.id,
        voteMutation,
    ]);

    const handleLike = useCallback((e: React.MouseEvent) => applyVote(1, e), [applyVote]);
    const handleDownvote = useCallback((e: React.MouseEvent) => applyVote(-1, e), [applyVote]);

    return {
        score,
        isLiked,
        isDownvoted,
        handleLike,
        handleDownvote,
    };
}
