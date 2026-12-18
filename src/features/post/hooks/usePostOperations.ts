import React, { useCallback, useRef } from "react";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { translate } from "@/shared/hooks/useTranslate";
import { toast } from "@/shared/store/useToastStore";
import { useDeletePostMutation, useUpdatePostMutation } from "@/shared/api/useQueries";
import type { UpdatePostDto } from "@/shared/api/types";
import { usePostsStore } from "../store/usePostsStore";
import { type PostData } from "../types";

export interface UsePostOperationsOptions {
    post: PostData;
    onDelete?: (id: string | number) => void;
    onEdit?: (id: string | number, data: Partial<PostData>) => void;
    setShowActionMenu: (show: boolean) => void;
    setShowEditModal: (show: boolean) => void;
}

function buildToggleTagList(currentTags: string[], tagName: string, enabled: boolean): string[] {
    const filtered = currentTags.filter((t) => t.toLowerCase() !== tagName);
    return enabled ? [...filtered, tagName] : filtered;
}

export function usePostOperations({
    post,
    onDelete,
    onEdit,
    setShowActionMenu,
    setShowEditModal,
}: UsePostOperationsOptions) {
    const user = useAuthStore((state) => state.user);
    const isLoggedIn = !!user;
    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);
    const updatePostMutation = useUpdatePostMutation();
    const deletePostMutation = useDeletePostMutation();
    const isDeletingRef = useRef(false);

    const applyUpdateWithRollback = useCallback(async (
        updates: Partial<PostData>,
        dto: UpdatePostDto,
    ): Promise<boolean> => {
        const snapshot: Partial<PostData> = {
            title: post.title,
            content: post.content,
            linkUrl: post.linkUrl,
            images: post.images,
            tags: post.tags,
            gameTag: post.gameTag,
            pinned: post.pinned,
            allowComments: post.allowComments,
            locked: post.locked,
            isSpoiler: post.isSpoiler,
            isNsfw: post.isNsfw,
        };

        usePostsStore.getState().updatePost(post.id, updates);
        onEdit?.(post.id, updates);

        try {
            await updatePostMutation.mutateAsync({ id: post.id, data: dto });
            return true;
        } catch (err) {
            usePostsStore.getState().updatePost(post.id, snapshot);
            onEdit?.(post.id, snapshot);
            const message = err instanceof Error && err.message ? err.message : translate("post.updateFailed");
            toast.error(message);
            return false;
        }
    }, [post, onEdit, updatePostMutation]);

    const handleDelete = useCallback(async (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (isDeletingRef.current) return;
        if (!requireVerifiedEmail(translate("post.actionDelete"))) return;
        isDeletingRef.current = true;
        setShowActionMenu(false);

        const snapshot = { ...post };
        usePostsStore.getState().deletePost(post.id);

        try {
            if (typeof post.id === "string") {
                await deletePostMutation.mutateAsync(post.id);
            }
            onDelete?.(post.id);
        } catch (err) {
            usePostsStore.getState().addPost(snapshot);
            const message = err instanceof Error && err.message ? err.message : translate("post.deleteFailed");
            toast.error(message);
        } finally {
            isDeletingRef.current = false;
        }
    }, [requireVerifiedEmail, setShowActionMenu, post, deletePostMutation, onDelete]);

    const handleEdit = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        if (!requireVerifiedEmail(translate("post.actionEdit"))) return;
        setShowActionMenu(false);
        setShowEditModal(true);
    }, [requireVerifiedEmail, setShowActionMenu, setShowEditModal]);

    const handleSaveEdit = useCallback(async (data: Partial<PostData>): Promise<boolean> => {
        if (!requireVerifiedEmail(translate("post.actionEdit"))) return false;

        let updatedTags = data.tags !== undefined ? [...data.tags] : [...(post.tags || [])];
        if (data.isSpoiler !== undefined) {
            updatedTags = buildToggleTagList(updatedTags, "spoiler", data.isSpoiler);
        }
        if (data.isNsfw !== undefined) {
            updatedTags = buildToggleTagList(updatedTags, "nsfw", data.isNsfw);
        }

        const updates: Partial<PostData> = {
            ...data,
            tags: updatedTags,
        };

        const dto: UpdatePostDto = {
            title: data.title,
            content: data.content,
            ...(data.linkUrl ? { linkUrl: data.linkUrl } : {}),
            images: data.images,
            tags: updatedTags,
            gameTag: data.gameTag,
            ...(data.pinned !== undefined ? { pinned: data.pinned } : {}),
            allowComments: data.allowComments,
        };

        return await applyUpdateWithRollback(updates, dto);
    }, [requireVerifiedEmail, post.tags, applyUpdateWithRollback]);

    const handleToggleAllowComments = useCallback(async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!requireVerifiedEmail(translate("post.actionToggleComments"))) return;
        const nextAllowComments = post.allowComments === false;
        setShowActionMenu(false);
        await applyUpdateWithRollback(
            { allowComments: nextAllowComments },
            { allowComments: nextAllowComments },
        );
    }, [requireVerifiedEmail, post.allowComments, setShowActionMenu, applyUpdateWithRollback]);

    const handleToggleSpoiler = useCallback(async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!requireVerifiedEmail(translate("post.actionToggleSpoiler"))) return;
        const nextSpoiler = !post.isSpoiler;
        setShowActionMenu(false);
        const newTags = buildToggleTagList(post.tags || [], "spoiler", nextSpoiler);
        await applyUpdateWithRollback(
            { isSpoiler: nextSpoiler, tags: newTags },
            { tags: newTags },
        );
    }, [requireVerifiedEmail, post.isSpoiler, post.tags, setShowActionMenu, applyUpdateWithRollback]);

    const handleToggleNsfw = useCallback(async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!requireVerifiedEmail(translate("post.actionToggleNsfw"))) return;
        const nextNsfw = !post.isNsfw;
        setShowActionMenu(false);
        const newTags = buildToggleTagList(post.tags || [], "nsfw", nextNsfw);
        await applyUpdateWithRollback(
            { isNsfw: nextNsfw, tags: newTags },
            { tags: newTags },
        );
    }, [requireVerifiedEmail, post.isNsfw, post.tags, setShowActionMenu, applyUpdateWithRollback]);

    const handleTogglePin = useCallback(async (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (!isLoggedIn) return;
        if (!requireVerifiedEmail(translate("post.actionTogglePin"))) return;
        setShowActionMenu(false);
        const nextPinned = !post.pinned;
        await applyUpdateWithRollback(
            { pinned: nextPinned },
            { pinned: nextPinned },
        );
    }, [isLoggedIn, requireVerifiedEmail, setShowActionMenu, post.pinned, applyUpdateWithRollback]);

    const handleToggleLock = useCallback(async (e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (!isLoggedIn) return;
        if (!requireVerifiedEmail(translate("post.actionToggleComments"))) return;
        setShowActionMenu(false);
        const nextLocked = !post.locked;
        await applyUpdateWithRollback(
            { locked: nextLocked },
            { locked: nextLocked },
        );
    }, [isLoggedIn, requireVerifiedEmail, setShowActionMenu, post.locked, applyUpdateWithRollback]);

    return {
        handleDelete,
        handleEdit,
        handleSaveEdit,
        handleToggleAllowComments,
        handleToggleSpoiler,
        handleToggleNsfw,
        handleTogglePin,
        handleToggleLock,
    };
}
