import React, { useState, useRef, useMemo, useEffect } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { X as faXmark, Warning as faTriangleExclamation } from "@phosphor-icons/react";
import { Spinner, TabBar, TagsInput, type TabBarItem } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useCommunitiesStore } from "@/features/community";
import { type CommunityData } from "@/features/community/types";
import { useCreatePostModalStore } from "@/features/feed/store/useCreatePostModalStore";
import { usePostsStore } from "@/features/post/store/usePostsStore";
import { useRegisterOverlay } from "@/shared/utils/overlayManager";
import { useHotkeys } from "@/shared/hooks/useHotkeys";
import { RichTextEditor } from "@/shared/components/ui/RichTextEditor";
import {
    AttachmentPicker,
    type EditableAttachment,
    createAttachmentFromFile,
    prepareAttachmentsForSave,
    revokeAttachmentUrls,
    getCurrentAuthor,
    savePostDraft,
    loadPostDraft,
    clearPostDraft,
    hasPostDraftContent,
    PostLinkEmbed,
    extractPostLinkFromText,
} from "@/features/post";
import { IMAGE_ACCEPT, MAX_IMAGES, validateAttachment } from "@/features/post/helpers/postAttachmentLimits";
import type { CreatePostPayload, PostDataWithSettings } from "@/features/feed/types";
import { useCreatePostMutation } from "@/shared/api/useQueries";
import { mapPostDtoToPostData } from "@/shared/api";
import { toast } from "@/shared/store/useToastStore";
import { HASHTAG_REGEX } from "@/features/feed/constants";
import { CommunitySelector } from "./CommunitySelector";
import { PostSettingsSection } from "./PostSettingsSection";
import { PollBuilderSection } from "./PollBuilderSection";
import {
    type ComposerTab,
    mergeLegacyLinkIntoContent,
    pruneDismissedUrls,
    validateUnifiedComposer,
} from "./createPostHelpers";

export type { CreatePostPayload };

const extractHashtags = (text: string): string[] => {
    const matches = text.match(HASHTAG_REGEX) ?? [];
    const seen = new Set<string>();
    matches.forEach((m) => seen.add(m.slice(1)));
    return Array.from(seen);
};

export interface CreatePostModalProps {
    isOpen?: boolean;
    onClose?: () => void;
    defaultCommunityId?: string | number | null;
    onPostCreated?: (payload: CreatePostPayload) => void;
    initialTitle?: string;
    initialContent?: string;
}

export const CreatePostModal = ({
    isOpen: propIsOpen,
    onClose: propOnClose,
    defaultCommunityId: propDefaultCommunityId,
    onPostCreated,
    initialTitle = "",
    initialContent = "",
}: CreatePostModalProps) => {
    const { t } = useTranslation();
    const user = useAuthStore((s) => s.user);

    const storeIsOpen = useCreatePostModalStore((s) => s.isOpen);
    const storeDefaultCommunityId = useCreatePostModalStore((s) => s.defaultCommunityId);
    const storeClose = useCreatePostModalStore((s) => s.closeCreatePost);

    const isVisible = propIsOpen !== undefined ? propIsOpen : storeIsOpen;
    const handleClose = propOnClose || storeClose;

    const effectiveDefaultCommunityId = propDefaultCommunityId !== undefined ? propDefaultCommunityId : storeDefaultCommunityId;

    const communities = useCommunitiesStore((s) => s.communities);
    const getCommunityById = useCommunitiesStore((s) => s.getCommunityById);
    const joinedCommunities = useMemo(() => {
        const joined = communities.filter((c) => c.joined || (c as CommunityData & { isJoined?: boolean }).isJoined);
        return joined.length > 0 ? joined : communities;
    }, [communities]);

    const addPost = usePostsStore((s) => s.addPost);
    const createPostMutation = useCreatePostMutation();

    const [postType, setPostType] = useState<ComposerTab>("standard");
    const [title, setTitle] = useState(initialTitle);
    const [content, setContent] = useState(initialContent);
    const [dismissedLinkUrls, setDismissedLinkUrls] = useState<string[]>([]);
    const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
    const [pollAllowMultiple, setPollAllowMultiple] = useState(false);
    const [pollDurationHours, setPollDurationHours] = useState<number | null>(72);
    const [tags, setTags] = useState<string[]>([]);
    const [communityId, setCommunityId] = useState<number | string | null>(effectiveDefaultCommunityId || null);
    const [allowComments, setAllowComments] = useState(true);
    const [pinned, setPinned] = useState(false);
    const [isSpoiler, setIsSpoiler] = useState(false);
    const [isNsfw, setIsNsfw] = useState(false);
    const [attachments, setAttachments] = useState<EditableAttachment[]>([]);
    const [isPosting, setIsPosting] = useState(false);
    const [submitAttempted, setSubmitAttempted] = useState(false);

    const isPostingRef = useRef(false);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const userId = user?.id ? String(user.id) : undefined;

    // Sync effective community ID when default prop/store changes
    const [prevDefaultCommunityId, setPrevDefaultCommunityId] = useState(effectiveDefaultCommunityId);
    if (effectiveDefaultCommunityId !== prevDefaultCommunityId) {
        setPrevDefaultCommunityId(effectiveDefaultCommunityId);
        if (effectiveDefaultCommunityId !== null && effectiveDefaultCommunityId !== undefined) {
            setCommunityId(effectiveDefaultCommunityId);
        }
    }

    // Restore user's localStorage post draft when modal opens (if no explicit initial content)
    const [prevIsVisible, setPrevIsVisible] = useState(false);
    if (isVisible !== prevIsVisible) {
        setPrevIsVisible(isVisible);
        if (isVisible && userId && !initialTitle && !initialContent) {
            const saved = loadPostDraft(userId);
            if (saved) {
                setPostType(saved.postType === "poll" ? "poll" : "standard");
                setTitle(saved.title);
                setContent(
                    saved.postType === "link"
                        ? mergeLegacyLinkIntoContent(saved.content, saved.linkUrl)
                        : saved.content
                );
                setDismissedLinkUrls([]);
                setPollOptions(saved.pollOptions);
                setPollAllowMultiple(saved.pollAllowMultiple);
                setPollDurationHours(saved.pollDurationHours);
                setTags(saved.tags);
                if (saved.communityId !== null && !effectiveDefaultCommunityId) {
                    setCommunityId(saved.communityId);
                }
                setAllowComments(saved.allowComments);
                setPinned(saved.pinned);
                setIsSpoiler(saved.isSpoiler);
                setIsNsfw(saved.isNsfw);
            }
        }
    }

    const hasDraftContent = useMemo(
        () => hasPostDraftContent({ title, content, tags, pollOptions }),
        [title, content, tags, pollOptions]
    );

    // Debounced auto-save of user's post draft to localStorage
    useEffect(() => {
        if (!isVisible || !userId) return;

        const timer = window.setTimeout(() => {
            savePostDraft(userId, {
                postType,
                title,
                content,
                linkUrl: "",
                pollOptions,
                pollAllowMultiple,
                pollDurationHours,
                tags,
                communityId,
                allowComments,
                pinned,
                isSpoiler,
                isNsfw,
            });
        }, 300);

        return () => window.clearTimeout(timer);
    }, [
        isVisible,
        userId,
        postType,
        title,
        content,
        pollOptions,
        pollAllowMultiple,
        pollDurationHours,
        tags,
        communityId,
        allowComments,
        pinned,
        isSpoiler,
        isNsfw,
    ]);

    const attachmentsRef = useRef<EditableAttachment[]>(attachments);
    useEffect(() => {
        attachmentsRef.current = attachments;
    }, [attachments]);

    // Revoke any remaining blob: object URLs on unmount to prevent browser RAM leaks
    useEffect(() => {
        return () => {
            if (attachmentsRef.current.length > 0) {
                revokeAttachmentUrls(attachmentsRef.current);
            }
        };
    }, []);

    const resetForm = () => {
        if (attachmentsRef.current.length > 0) {
            revokeAttachmentUrls(attachmentsRef.current);
        }
        setPostType("standard");
        setTitle("");
        setContent("");
        setDismissedLinkUrls([]);
        setPollOptions(["", ""]);
        setPollAllowMultiple(false);
        setPollDurationHours(72);
        setTags([]);
        setAttachments([]);
        setAllowComments(true);
        setPinned(false);
        setIsSpoiler(false);
        setIsNsfw(false);
        setSubmitAttempted(false);
        clearPostDraft(userId);
    };

    const handleCloseWithDraftFlush = () => {
        if (userId && !initialTitle && !initialContent) {
            savePostDraft(userId, {
                postType,
                title,
                content,
                linkUrl: "",
                pollOptions,
                pollAllowMultiple,
                pollDurationHours,
                tags,
                communityId,
                allowComments,
                pinned,
                isSpoiler,
                isNsfw,
            });
        }
        handleClose();
    };

    useRegisterOverlay({
        id: "create-post-modal",
        isOpen: isVisible,
        onClose: handleCloseWithDraftFlush,
        priority: 100,
    });

    const targetCommunity = useMemo(() => {
        const targetId = communityId || effectiveDefaultCommunityId;
        if (!targetId) return null;
        return communities.find((c) => String(c.id) === String(targetId)) || null;
    }, [communities, communityId, effectiveDefaultCommunityId]);

    const postTypeTabs: TabBarItem<ComposerTab>[] = useMemo(
        () => [
            { id: "standard", label: t("feed.postType.standard", { defaultValue: "Post" }) },
            { id: "poll", label: t("feed.postType.poll", { defaultValue: "Poll" }) },
        ],
        [t]
    );

    const dynamicPlaceholder = useMemo(() => {
        if (postType === "poll") {
            return t("feed.link.optionalNotePlaceholder", {
                defaultValue: "Add an optional note or commentary...",
            });
        }
        if (targetCommunity) {
            return t("feed.shareWithCommunity", { name: targetCommunity.name });
        }
        return t("feed.shareThoughtPlaceholder");
    }, [postType, targetCommunity, t]);

    const handleContentChange = (nextContent: string) => {
        setContent(nextContent);
        setDismissedLinkUrls((prev) => pruneDismissedUrls(prev, nextContent));
    };

    const handleQuickImageClick = () => {
        imageInputRef.current?.click();
    };

    const handleQuickImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        const currentImages = attachments.length;
        const remaining = MAX_IMAGES - currentImages;
        if (remaining <= 0) {
            toast.error(t("post.attachment.maxImages", { max: MAX_IMAGES }));
            e.target.value = "";
            return;
        }

        const newAttachments: EditableAttachment[] = [];
        for (const file of Array.from(files)) {
            if (newAttachments.length >= remaining) {
                toast.error(t("post.attachment.onlyImagesAllowed", { max: MAX_IMAGES }));
                break;
            }
            const validationError = validateAttachment(file);
            if (validationError) {
                toast.error(validationError);
                continue;
            }
            newAttachments.push(createAttachmentFromFile(file));
        }

        if (newAttachments.length > 0) {
            setAttachments((prev) => [...prev, ...newAttachments]);
        }
        e.target.value = "";
    };

    const titleLen = title.trim().length;
    const contentLen = content.trim().length;
    const isPollPost = postType === "poll";
    const dismissedLinkSet = useMemo(() => new Set(dismissedLinkUrls), [dismissedLinkUrls]);
    const detectedLink = useMemo(
        () => (postType === "standard" ? extractPostLinkFromText(content, dismissedLinkSet) : null),
        [postType, content, dismissedLinkSet]
    );
    const hasDetectedLink = postType === "standard" && detectedLink !== null;
    const trimmedPollOptions = useMemo(
        () => pollOptions.map((o) => o.trim()).filter(Boolean),
        [pollOptions]
    );
    const pollValidationError = useMemo(() => {
        if (postType !== "poll") return null;
        if (trimmedPollOptions.some((opt) => opt.length > 100)) {
            return t("feed.poll.optionMaxLenError", {
                defaultValue: "Each option can be at most 100 characters.",
            });
        }
        const lowerSet = new Set(trimmedPollOptions.map((opt) => opt.toLowerCase()));
        if (lowerSet.size !== trimmedPollOptions.length) {
            return t("feed.poll.duplicateOptionsError", {
                defaultValue: "Poll options must be unique.",
            });
        }
        if (submitAttempted && trimmedPollOptions.length < 2) {
            return t("feed.poll.minOptionsError", {
                defaultValue: "Add at least 2 valid options.",
            });
        }
        return null;
    }, [postType, trimmedPollOptions, submitAttempted, t]);

    const { effectiveType: effectivePostType, hasValidContent } = validateUnifiedComposer({
        tab: postType,
        title,
        content,
        hasDetectedLink,
        trimmedPollOptions,
    });
    const canPost = communityId !== null && communityId !== undefined && hasValidContent && !isPosting;

    const requireVerifiedEmail = useAuthStore((state) => state.requireVerifiedEmail);

    const handlePost = async () => {
        if (isPostingRef.current) return;
        if (!requireVerifiedEmail(t("feed.actionCreatePost"))) return;

        setSubmitAttempted(true);
        if (!communityId || !hasValidContent) return;

        isPostingRef.current = true;
        setIsPosting(true);

        const contentHashtags = extractHashtags(content);
        const baseTags = Array.from(new Set([...contentHashtags, ...tags]));
        const hasSpoilerTag = baseTags.some((tag) => tag.toLowerCase() === "spoiler");
        const hasNsfwTag = baseTags.some((tag) => tag.toLowerCase() === "nsfw");
        const combinedTags = [
            ...baseTags,
            ...(isSpoiler && !hasSpoilerTag ? ["spoiler"] : []),
            ...(isNsfw && !hasNsfwTag ? ["nsfw"] : []),
        ];

        const normalizedLinkUrl =
            effectivePostType === "link" && detectedLink ? detectedLink.url : undefined;
        const pollPayload =
            effectivePostType === "poll"
                ? {
                      options: trimmedPollOptions,
                      allowMultiple: pollAllowMultiple,
                      durationHours: pollDurationHours,
                  }
                : undefined;

        const payload: CreatePostPayload = {
            type: effectivePostType,
            title: title.trim() || undefined,
            content: content.trim(),
            linkUrl: normalizedLinkUrl,
            poll: pollPayload,
            communityId: communityId ?? undefined,
            privacy: "public",
            allowComments,
            pinned,
            isSpoiler,
            isNsfw,
            tags: combinedTags,
            attachments,
        };

        try {
            if (onPostCreated) {
                await onPostCreated(payload);
            } else {
                // Direct fallback submission
                const { images } = await prepareAttachmentsForSave(attachments);
                const comm = getCommunityById(communityId);
                const currentAuthor = getCurrentAuthor();

                const newPost: PostDataWithSettings = {
                    id: Date.now(),
                    type: effectivePostType,
                    author: currentAuthor,
                    authorAvatar: user?.avatarUrl || user?.avatar_url || "",
                    community: comm ? {
                        id: comm.id,
                        name: comm.name,
                        logo: comm.logo,
                        backdrop: comm.backdrop,
                    } : undefined,
                    communityId,
                    communityName: comm?.name,
                    gameTag: comm?.name ?? "General",
                    gameBadge: comm?.tag ?? undefined,
                    timeAgo: t('feed.justNow'),
                    title: title.trim() || content.slice(0, 80) + (content.length > 80 ? "..." : ""),
                    content: content.trim(),
                    linkUrl: normalizedLinkUrl ?? null,
                    poll: pollPayload
                        ? {
                              allowMultiple: Boolean(pollPayload.allowMultiple),
                              expiresAt:
                                  typeof pollPayload.durationHours === "number"
                                      ? new Date(Date.now() + pollPayload.durationHours * 3600_000).toISOString()
                                      : null,
                              isExpired: false,
                              totalVoters: 0,
                              userVotedOptionIds: [],
                              options: pollPayload.options.map((label, idx) => ({
                                  id: `tmp-${idx}`,
                                  label,
                                  position: idx,
                                  votesCount: 0,
                              })),
                          }
                        : null,
                    images: images.length > 0 ? images : undefined,
                    tags: combinedTags,
                    likes: 0,
                    upvotes: 0,
                    downvotes: 0,
                    score: 0,
                    comments: 0,
                    privacy: "public",
                    allowComments,
                    pinned,
                    isSpoiler,
                    isNsfw,
                };

                if (communityId) {
                    const created = await createPostMutation.mutateAsync({
                        communityId: String(communityId),
                        type: effectivePostType,
                        title: title.trim() || undefined,
                        content: content.trim(),
                        linkUrl: normalizedLinkUrl,
                        poll: pollPayload,
                        images: images.length > 0 ? images : undefined,
                        tags: combinedTags,
                        allowComments,
                    });
                    if (created) {
                        addPost({
                            ...mapPostDtoToPostData(created),
                            communityId: created.communityId ?? communityId,
                        } as PostDataWithSettings);
                    } else {
                        addPost(newPost);
                    }
                } else {
                    addPost(newPost);
                }
            }

            // Reset and close
            resetForm();
            handleClose();
        } catch (err) {
            toast.error(
                err instanceof Error && err.message
                    ? err.message
                    : t("feed.postSubmitError")
            );
        } finally {
            isPostingRef.current = false;
            setIsPosting(false);
        }
    };

    useHotkeys(
        ["Mod", "Enter"],
        () => {
            void handlePost();
        },
        { ignoreInput: false, enabled: Boolean(isVisible) }
    );

    if (!isVisible) return null;

    return (
        <div className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-hidden animate-fade-in select-none">
            {/* Hidden File Inputs */}
            <input
                ref={imageInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                onChange={handleQuickImageChange}
                className="hidden"
            />

            {/* Backdrop click to cancel */}
            <div className="absolute inset-0" onClick={handleCloseWithDraftFlush} />

            {/* Modal Dialog Card (Centered 760-840px, themed surface canvas, responsive full-screen on mobile) */}
            <div
                className="relative w-full max-w-[800px] h-full sm:h-auto sm:max-h-[88vh] sm:rounded-2xl bg-surface text-text border-0 sm:border sm:border-border shadow-2xl shadow-black/25 dark:shadow-black/90 flex flex-col overflow-hidden z-10 select-text animate-modal"
                onClick={(e) => e.stopPropagation()}
            >
                {/* ================= MINIMAL TOP HEADER ================= */}
                <div className="sticky top-0 z-20 shrink-0 flex items-center justify-between px-6 py-3.5 bg-surface border-b border-border">
                    <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-text-faint">
                            {t('feed.createPost')}
                        </span>
                        {userId && hasDraftContent && (
                            <span className="text-[11px] text-text-faint flex items-center gap-1.5 ml-1 animate-fade-in">
                                <span>•</span>
                                <span>{t('feed.draftSaved')}</span>
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="text-text-muted hover:text-rose-400 underline transition-colors cursor-pointer"
                                    title={t('feed.discardDraft')}
                                >
                                    {t('feed.discardDraft')}
                                </button>
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={handleCloseWithDraftFlush}
                        className="text-text-faint hover:text-text transition-colors p-1 cursor-pointer"
                        title={t('common.close')}
                        aria-label={t('common.close')}
                    >
                        <FontAwesomeIcon icon={faXmark} className="text-sm" />
                    </button>
                </div>

                {/* ================= CONTINUOUS WRITING CANVAS BODY ================= */}
                <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-5 flex flex-col gap-3 overscroll-contain">
                    {/* 1. Contextual Community Control & Post Type Selector */}
                    <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5">
                        <CommunitySelector
                            value={communityId}
                            onChange={(val) => {
                                setCommunityId(val);
                                setSubmitAttempted(false);
                            }}
                            communities={joinedCommunities}
                            hasError={submitAttempted && !communityId}
                        />
                        <TabBar
                            items={postTypeTabs}
                            value={postType}
                            onChange={(nextType) => {
                                setPostType(nextType);
                                setSubmitAttempted(false);
                            }}
                            variant="segmented"
                            layout="fit"
                            size="sm"
                            ariaLabel={t("feed.postType.ariaLabel", { defaultValue: "Post type" })}
                        />
                    </div>

                    {/* 2. Prominent Title Input (Continuous editorial typography) */}
                    <div className="w-full pt-1">
                        <input
                            type="text"
                            value={title}
                            spellCheck={false}
                            autoCorrect="off"
                            maxLength={200}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder={t('feed.postTitlePlaceholder')}
                            className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 text-2xl sm:text-3xl font-bold tracking-tight text-text placeholder:text-text-faint/35 p-0 leading-tight"
                        />
                        {submitAttempted && isPollPost && titleLen === 0 && (
                            <p className="text-[11px] text-rose-400 font-medium flex items-center gap-1.5 mt-1 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t("feed.titleRequiredError", { defaultValue: "Title is required for this post type." })}</span>
                            </p>
                        )}
                        {!isPollPost && !hasDetectedLink && title.trim().length > 0 && title.trim().length < 6 && (
                            <p className="text-[11px] text-amber-400 font-medium flex items-center gap-1.5 mt-1 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t('feed.titleMinLenError', { min: 6, current: title.trim().length })}</span>
                            </p>
                        )}
                    </div>

                    {/* 2b. Poll Builder */}
                    {postType === "poll" && (
                        <PollBuilderSection
                            options={pollOptions}
                            onOptionsChange={setPollOptions}
                            allowMultiple={pollAllowMultiple}
                            onAllowMultipleChange={setPollAllowMultiple}
                            durationHours={pollDurationHours}
                            onDurationHoursChange={setPollDurationHours}
                            error={pollValidationError}
                        />
                    )}

                    {/* 3. Lightweight Tags Chips */}
                    <TagsInput tags={tags} onChange={setTags} />

                    {/* 4. Seamless Continuous Writing Canvas */}
                    <div className={`w-full flex-1 ${isPollPost ? "min-h-[140px]" : "min-h-[220px]"} flex flex-col`}>
                        <RichTextEditor
                            value={content}
                            onChange={handleContentChange}
                            placeholder={dynamicPlaceholder}
                            onAddImage={handleQuickImageClick}
                            variant="seamless"
                            minHeight={isPollPost ? "120px" : "200px"}
                        />
                        {!isPollPost && !hasDetectedLink && submitAttempted && contentLen === 0 && (
                            <p className="text-[11px] text-rose-400 font-medium flex items-center gap-1.5 mt-1 shrink-0 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t('feed.contentMinLenError', { min: 10, current: 0 })}</span>
                            </p>
                        )}
                        {!isPollPost && !hasDetectedLink && content.trim().length > 0 && content.trim().length < 10 && (
                            <p className="text-[11px] text-amber-400 font-medium flex items-center gap-1.5 mt-1 shrink-0 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t('feed.contentMinLenError', { min: 10, current: content.trim().length })}</span>
                            </p>
                        )}
                        {content.trim().length > 10000 && (
                            <p className="text-[11px] text-amber-400 font-medium flex items-center gap-1.5 mt-1 shrink-0 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t('feed.contentMaxLenError', { max: 10000 })}</span>
                            </p>
                        )}
                    </div>

                    {/* 4b. Auto-detected Link Preview */}
                    {postType === "standard" && detectedLink && (
                        <div className="flex flex-col gap-1.5 animate-fade-in">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-medium text-text-faint">
                                    {t("feed.link.detectedPreview", {
                                        defaultValue: "Detected link preview",
                                    })}
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setDismissedLinkUrls((prev) =>
                                            prev.includes(detectedLink.url) ? prev : [...prev, detectedLink.url]
                                        )
                                    }
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted hover:text-rose-400 transition-colors cursor-pointer"
                                    aria-label={t("feed.link.removePreview", {
                                        defaultValue: "Remove link preview",
                                    })}
                                    title={t("feed.link.removePreview", {
                                        defaultValue: "Remove link preview",
                                    })}
                                >
                                    <FontAwesomeIcon icon={faXmark} className="text-xs" />
                                    <span>{t("feed.link.removePreview", { defaultValue: "Remove preview" })}</span>
                                </button>
                            </div>
                            <PostLinkEmbed url={detectedLink.url} compact />
                        </div>
                    )}

                    {/* 5. Attachments Preview (If attachments exist) */}
                    {attachments.length > 0 && (
                        <div className="pt-2 border-t border-border">
                            <span className="text-[11px] font-medium text-text-faint mb-2 block">
                                {t('feed.attachmentsLabelCount', { count: attachments.length })}
                            </span>
                            <AttachmentPicker
                                attachments={attachments}
                                onChange={setAttachments}
                                showToolbar={false}
                                compactToolbar
                            />
                        </div>
                    )}

                    {/* 6. Post Settings (Compact Horizontal Panel) */}
                    <PostSettingsSection
                        allowComments={allowComments}
                        onAllowCommentsChange={setAllowComments}
                        pinned={pinned}
                        onPinnedChange={setPinned}
                        isSpoiler={isSpoiler}
                        onSpoilerChange={setIsSpoiler}
                        isNsfw={isNsfw}
                        onNsfwChange={setIsNsfw}
                        canPin={
                            user?.role === "admin" ||
                            (() => {
                                const c = communityId ? getCommunityById(communityId) : undefined;
                                const role = (c as { myRole?: string | null } | undefined)?.myRole?.toUpperCase();
                                return role === "OWNER" || role === "MODERATOR";
                            })()
                        }
                    />
                </div>

                {/* ================= MINIMAL FOOTER ================= */}
                <div className="sticky bottom-0 z-20 shrink-0 px-6 py-3 bg-surface border-t border-border flex items-center justify-between">
                    {/* Left: Quiet shortcut hint */}
                    <div className="flex items-center">
                        <span className="hidden sm:inline text-[11px] text-text-faint/60 select-none">
                            <kbd className="font-mono text-text-faint">⌘</kbd> + <kbd className="font-mono text-text-faint">Enter</kbd> {t('feed.shortcutToPublish')}
                        </span>
                    </div>

                    {/* Right: Cancel as quiet text, Publish Post as only prominent button */}
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={handleCloseWithDraftFlush}
                            className="px-3 py-1.5 text-xs font-medium text-text-muted hover:text-text transition-colors cursor-pointer"
                        >
                            {t('common.cancel')}
                        </button>

                        <button
                            type="button"
                            onClick={() => void handlePost()}
                            disabled={isPosting}
                            aria-disabled={!canPost}
                            className={`px-5 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 ${
                                canPost
                                    ? "bg-primary hover:bg-primary-hover text-white shadow-sm cursor-pointer"
                                    : "bg-primary/30 text-white/40 cursor-pointer shadow-none"
                            }`}
                        >
                            {isPosting ? (
                                <>
                                    <Spinner size="xs" />
                                    <span>{t('common.loading')}</span>
                                </>
                            ) : (
                                <span>{t('feed.publishPost')}</span>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};
