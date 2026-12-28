import React, { useState, useRef, useMemo, useEffect, useId } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { X as faXmark, Warning as faTriangleExclamation } from "@phosphor-icons/react";
import { Spinner, TabBar, TagsInput, type TabBarItem } from "@/shared/components/ui";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useCommunitiesStore } from "@/features/community";
import { type CommunityData } from "@/features/community/types";
import { useCreatePostModalStore } from "@/features/feed/store/useCreatePostModalStore";
import { usePostsStore } from "@/features/post/store/usePostsStore";
import { overlayManager, useRegisterOverlay } from "@/shared/utils/overlayManager";
import { formatKeyCap, useHotkeys } from "@/shared/hooks/useHotkeys";
import { RichTextEditor } from "@/shared/components/ui/RichTextEditor";
import { AttachmentPicker } from "@/features/post/components/AttachmentPicker";
import {
    type EditableAttachment,
    createAttachmentFromFile,
    prepareAttachmentsForSave,
    revokeAttachmentUrls,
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
    const [submitStage, setSubmitStage] = useState<"idle" | "uploading" | "publishing">("idle");
    const [submitAttempted, setSubmitAttempted] = useState(false);
    const [titleTouched, setTitleTouched] = useState(false);
    const isPosting = submitStage !== "idle";

    const titleId = useId();
    const titleInputRef = useRef<HTMLTextAreaElement>(null);
    const modalRef = useRef<HTMLDivElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);
    const isPostingRef = useRef(false);
    const imageInputRef = useRef<HTMLInputElement>(null);
    const userId = user?.id ? String(user.id) : undefined;
    const modKeyLabel = useMemo(() => formatKeyCap("Mod"), []);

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
        setTitleTouched(false);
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

    // Save/restore focus and trap Tab inside the dialog when it is the active top overlay
    useEffect(() => {
        if (!isVisible) return;
        previousFocusRef.current = document.activeElement as HTMLElement | null;
        const focusTimer = window.setTimeout(() => {
            modalRef.current?.querySelector<HTMLElement>("textarea, input[type='text'], [contenteditable='true']")?.focus();
        }, 0);

        const handleTrapKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "Tab" || !modalRef.current) return;
            if (overlayManager.getTopOverlay()?.id !== "create-post-modal") return;
            const focusable = Array.from(
                modalRef.current.querySelectorAll<HTMLElement>(
                    'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])'
                )
            ).filter((el) => el.offsetParent !== null);
            if (focusable.length === 0) return;

            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const active = document.activeElement as HTMLElement | null;
            if (e.shiftKey) {
                if (active === first || !modalRef.current.contains(active)) {
                    e.preventDefault();
                    last.focus();
                }
            } else if (active === last || !modalRef.current.contains(active)) {
                e.preventDefault();
                first.focus();
            }
        };

        window.addEventListener("keydown", handleTrapKeyDown);
        return () => {
            window.clearTimeout(focusTimer);
            window.removeEventListener("keydown", handleTrapKeyDown);
            previousFocusRef.current?.focus?.();
        };
    }, [isVisible]);

    // Auto-resize title textarea so long titles wrap naturally without scrollbars
    useEffect(() => {
        if (!isVisible) return;
        const el = titleInputRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
    }, [title, isVisible]);

    const canPin = useMemo(() => {
        if (user?.role === "admin") return true;
        const c = communityId ? getCommunityById(communityId) : undefined;
        const role = (c as { myRole?: string | null } | undefined)?.myRole?.toUpperCase();
        return role === "OWNER" || role === "MODERATOR";
    }, [user?.role, communityId, getCommunityById]);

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
        setSubmitStage(attachments.length > 0 ? "uploading" : "publishing");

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
                const { images } = await prepareAttachmentsForSave(attachments);
                setSubmitStage("publishing");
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
                    ...(pinned ? { pinned: true } : {}),
                });
                if (!created) {
                    throw new Error(t("feed.postSubmitError"));
                }
                addPost({
                    ...mapPostDtoToPostData(created),
                    communityId: created.communityId ?? communityId,
                } as PostDataWithSettings);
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
            setSubmitStage("idle");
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
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className="relative w-full max-w-[800px] h-full sm:h-auto sm:max-h-[88vh] sm:rounded-2xl bg-surface text-text border-0 sm:border sm:border-border shadow-2xl shadow-black/25 dark:shadow-black/90 flex flex-col overflow-hidden z-10 select-text animate-zoom-in outline-none"
                onClick={(e) => e.stopPropagation()}
            >
                {/* ================= MINIMAL TOP HEADER ================= */}
                <div className="sticky top-0 z-20 shrink-0 flex items-center justify-between px-6 py-3 bg-surface border-b border-border">
                    <div className="flex items-center gap-2">
                        <h2 id={titleId} className="text-xs font-semibold uppercase tracking-[0.12em] text-text/85">
                            {t('feed.createPost')}
                        </h2>
                        {userId && hasDraftContent && (
                            <span className="text-[11px] text-text-faint flex items-center gap-1.5 ml-1 animate-fade-in">
                                <span>•</span>
                                <span>{t('feed.draftSaved')}</span>
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    className="text-text-muted hover:text-rose-600 dark:hover:text-rose-400 underline transition-colors cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 px-1"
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
                        className="w-9 h-9 -mr-1.5 rounded-lg flex items-center justify-center text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                        title={t('common.close')}
                        aria-label={t('common.close')}
                    >
                        <FontAwesomeIcon icon={faXmark} className="text-base" />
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
                            className="h-8 p-0.5 rounded-lg bg-surface-hover/80 border border-border/60"
                            tabClassName="h-7 px-3 rounded-md text-xs font-semibold aria-selected:bg-surface dark:aria-selected:bg-surface-active aria-selected:ring-1 aria-selected:ring-border/70 dark:aria-selected:ring-border-strong/80"
                        />
                    </div>

                    {/* 2. Prominent Title Input (Continuous editorial typography, natural wrapping) */}
                    <div className="w-full pt-1">
                        <textarea
                            ref={titleInputRef}
                            rows={1}
                            value={title}
                            maxLength={200}
                            aria-label={t('feed.postTitlePlaceholder')}
                            onChange={(e) => setTitle(e.target.value.replace(/\r?\n/g, " "))}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
                                    e.preventDefault();
                                }
                            }}
                            onBlur={() => setTitleTouched(true)}
                            placeholder={t('feed.postTitlePlaceholder')}
                            className="w-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 resize-none overflow-hidden text-xl sm:text-2xl font-bold tracking-tight text-text leading-snug placeholder:text-text-faint/65 placeholder:font-semibold p-0"
                        />
                        {title.length >= 160 && (
                            <p className="text-[11px] text-text-faint tabular-nums text-right mt-1">
                                {title.length}/200
                            </p>
                        )}
                        {submitAttempted && isPollPost && titleLen === 0 && (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1.5 mt-1 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t("feed.titleRequiredError", { defaultValue: "Title is required for this post type." })}</span>
                            </p>
                        )}
                        {!isPollPost && !hasDetectedLink && (titleTouched || submitAttempted) && title.trim().length > 0 && title.trim().length < 6 && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5 mt-1 animate-fade-in">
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
                            showToolbar={!isPollPost}
                            minHeight={isPollPost ? "120px" : "220px"}
                        />
                        {!isPollPost && !hasDetectedLink && submitAttempted && contentLen === 0 && (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1.5 mt-1 shrink-0 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t('feed.contentMinLenError', { min: 10, current: 0 })}</span>
                            </p>
                        )}
                        {!isPollPost && !hasDetectedLink && submitAttempted && content.trim().length > 0 && content.trim().length < 10 && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5 mt-1 shrink-0 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t('feed.contentMinLenError', { min: 10, current: content.trim().length })}</span>
                            </p>
                        )}
                        {contentLen >= 9000 && contentLen <= 10000 && (
                            <p className="text-[11px] text-text-faint tabular-nums text-right mt-1 shrink-0">
                                {contentLen}/10000
                            </p>
                        )}
                        {content.trim().length > 10000 && (
                            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium flex items-center gap-1.5 mt-1 shrink-0 animate-fade-in">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px]" />
                                <span>{t('feed.contentMaxLenError', { max: 10000 })} ({contentLen}/10000)</span>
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
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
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
                        canPin={canPin}
                    />
                </div>

                {/* ================= MINIMAL FOOTER ================= */}
                <div className="sticky bottom-0 z-20 shrink-0 px-6 py-3 bg-surface border-t border-border flex items-center justify-between gap-3">
                    {/* Left: Inline community error when scrolled down, or quiet shortcut hint */}
                    <div className="flex items-center min-w-0">
                        {submitAttempted && !communityId ? (
                            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1.5 truncate">
                                <FontAwesomeIcon icon={faTriangleExclamation} className="text-[10px] shrink-0" />
                                <span className="truncate">{t('feed.selectCommunityRequired')}</span>
                            </span>
                        ) : (
                            <span className="hidden sm:inline text-[11px] text-text-faint select-none">
                                <kbd className="font-mono text-text-muted">{modKeyLabel}</kbd> + <kbd className="font-mono text-text-muted">Enter</kbd> {t('feed.shortcutToPublish')}
                            </span>
                        )}
                    </div>

                    {/* Right: Cancel as quiet text, Publish Post as only prominent button */}
                    <div className="flex items-center gap-3 shrink-0">
                        <button
                            type="button"
                            onClick={handleCloseWithDraftFlush}
                            disabled={isPosting}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-text-muted hover:text-text hover:bg-surface-hover transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {t('common.cancel')}
                        </button>

                        <button
                            type="button"
                            onClick={() => void handlePost()}
                            disabled={isPosting}
                            aria-disabled={!canPost}
                            className={`px-5 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70 focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                                canPost
                                    ? "bg-primary hover:bg-primary-hover text-white shadow-xs cursor-pointer"
                                    : isPosting
                                      ? "bg-primary/80 text-white cursor-wait shadow-none"
                                      : "bg-primary/45 text-white/75 hover:bg-primary/55 cursor-pointer shadow-none"
                            }`}
                        >
                            {submitStage === "uploading" ? (
                                <>
                                    <Spinner size="xs" />
                                    <span>{t("feed.uploadingImages", { defaultValue: "Uploading..." })}</span>
                                </>
                            ) : submitStage === "publishing" ? (
                                <>
                                    <Spinner size="xs" />
                                    <span>{t("feed.publishingPost", { defaultValue: "Publishing..." })}</span>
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
