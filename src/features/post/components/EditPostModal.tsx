import { useRef, useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { Chat as faComment, PushPin as faThumbtack, Warning as faTriangleExclamation, EyeSlash as faEyeSlash } from "@phosphor-icons/react";
import { type PostData, type PostType } from "../types";
import { postToEditableAttachments, prepareAttachmentsForSave, revokeAttachmentUrls, type EditableAttachment } from "../helpers/postAttachments";
import { parsePostLink } from "../helpers/parsePostLink";
import { AttachmentPicker } from "./AttachmentPicker";
import { PostLinkEmbed } from "./post/PostLinkEmbed";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useHotkeys } from "@/shared/hooks/useHotkeys";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { toast } from "@/shared/store/useToastStore";
import { SettingRow, Switch } from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { RichTextEditor } from "@/shared/components/ui/RichTextEditor";

export interface EditPostModalProps {
    postType?: PostType;
    initialLinkUrl?: string;
    initialTitle: string;
    initialContent: string;
    initialAttachments?: Partial<Pick<PostData, "images">> | PostData;
    initialPrivacy?: "public" | "friends" | "private";
    initialAllowComments?: boolean;
    initialPinned?: boolean;
    initialSpoiler?: boolean;
    initialNsfw?: boolean;
    onClose: () => void;
    onSave: (data: {
        title: string;
        content: string;
        linkUrl?: string;
        images?: string[];
        privacy?: "public" | "friends" | "private";
        allowComments?: boolean;
        pinned?: boolean;
        isSpoiler?: boolean;
        isNsfw?: boolean;
    }) => void | boolean | Promise<void | boolean>;
}

export const EditPostModal = ({
    postType = "standard",
    initialLinkUrl = "",
    initialTitle,
    initialContent,
    initialAttachments,
    initialPrivacy,
    initialAllowComments,
    initialPinned,
    initialSpoiler,
    initialNsfw,
    onClose,
    onSave,
}: EditPostModalProps) => {
    const { t } = useTranslation();
    const isAdmin = useAuthStore((state) => state.user?.role === "admin");
    const [title, setTitle] = useState(initialTitle);
    const [content, setContent] = useState(initialContent);
    const [linkUrl, setLinkUrl] = useState(initialLinkUrl);
    const [attachments, setAttachments] = useState<EditableAttachment[]>(() =>
        initialAttachments ? postToEditableAttachments(initialAttachments) : []
    );
    const [privacy] = useState<"public" | "friends" | "private">(initialPrivacy ?? "public");
    const [allowComments, setAllowComments] = useState<boolean>(initialAllowComments ?? true);
    const [pinned, setPinned] = useState<boolean>(initialPinned ?? false);
    const [isSpoiler, setIsSpoiler] = useState<boolean>(initialSpoiler ?? false);
    const [isNsfw, setIsNsfw] = useState<boolean>(initialNsfw ?? false);
    const [isSaving, setIsSaving] = useState(false);
    const isSavingRef = useRef(false);

    const titleLen = title.trim().length;
    const contentLen = content.trim().length;
    const isPollPost = postType === "poll";
    const isTypedPost = postType === "poll" || postType === "link";
    const parsedLink = postType === "link" ? parsePostLink(linkUrl) : null;
    const isTitleValid = isPollPost
        ? titleLen >= 1 && titleLen <= 200
        : postType === "link"
          ? titleLen <= 200
          : titleLen === 0 || (titleLen >= 6 && titleLen <= 200);
    const isContentValid = isTypedPost
        ? contentLen <= 10000
        : contentLen >= 10 && contentLen <= 10000;
    const isLinkValid = postType !== "link" || parsedLink !== null;
    const canSave =
        isTitleValid &&
        isContentValid &&
        isLinkValid &&
        !isSaving;

    const handleSave = async () => {
        if (!canSave || isSavingRef.current) return;

        isSavingRef.current = true;
        setIsSaving(true);
        try {
            const { images } = await prepareAttachmentsForSave(attachments);
            const result = await onSave({
                title: title.trim(),
                content: content.trim(),
                ...(postType === "link" && parsedLink ? { linkUrl: parsedLink.url } : {}),
                images,
                privacy,
                allowComments,
                pinned,
                isSpoiler,
                isNsfw,
            });
            if (result !== false) {
                revokeAttachmentUrls(attachments);
                onClose();
            }
        } catch {
            toast.error(t("post.imageUploadFailed"));
        } finally {
            isSavingRef.current = false;
            setIsSaving(false);
        }
    };

    const handleClose = () => {
        revokeAttachmentUrls(attachments);
        onClose();
    };

    useHotkeys(
        ["Mod", "Enter"],
        () => {
            if (canSave) {
                void handleSave();
            }
        },
        { ignoreInput: false }
    );

    return (
        <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
        >
            <AppModal
                isOpen
                onClose={handleClose}
                title={t('post.edit')}
                maxWidth="lg"
                overlayId="edit-post-modal"
                overlayPriority={100}
                bodyClassName="flex flex-col p-5 gap-4 scrollbar-none space-y-0"
                footer={
                    <div className="flex flex-row gap-3 w-full">
                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={isSaving}
                            className="flex-1 py-2.5 rounded-full font-semibold text-sm text-text bg-surface hover:bg-surface-hover transition-colors disabled:opacity-50 cursor-pointer"
                        >
                            {t('common.cancel')}
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleSave()}
                            disabled={!canSave}
                            className={`flex-1 py-2.5 rounded-full font-semibold text-sm transition-colors cursor-pointer ${
                                canSave
                                    ? "bg-primary text-white hover:bg-primary-hover shadow-sm"
                                    : "bg-surface text-text-faint cursor-not-allowed"
                            }`}
                        >
                            {isSaving ? t('common.loading') : t('post.saveEdit')}
                        </button>
                    </div>
                }
            >
                    {isTypedPost && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-surface-hover/40 px-3.5 py-2 text-xs">
                            <span className="font-semibold text-text">
                                {t("post.editTypeLabel", { defaultValue: "Post type:" })}{" "}
                                <span className="text-primary">
                                    {t(`feed.postType.${postType}`, { defaultValue: postType })}
                                </span>
                            </span>
                            {postType === "poll" && (
                                <span className="text-[11px] text-text-muted">
                                    {t("post.editPollOptionsImmutable", {
                                        defaultValue: "Poll options cannot be changed after publishing.",
                                    })}
                                </span>
                            )}
                        </div>
                    )}

                    <div className="flex flex-col gap-2">
                        <label htmlFor="edit-post-title" className="text-sm font-semibold text-text">
                            {t('feed.postTitle')}
                        </label>
                        <input
                            id="edit-post-title"
                            type="text"
                            value={title}
                            maxLength={200}
                            spellCheck={false}
                            autoCorrect="off"
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder={t('feed.postTitle')}
                            className="w-full h-10 px-4 bg-surface-hover border border-border rounded-xl text-sm text-text placeholder:text-text-faint focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all"
                        />
                        {isPollPost && title.trim().length === 0 && (
                            <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 mt-0.5">
                                <FontAwesomeIcon icon={faTriangleExclamation} />
                                <span>{t("feed.titleRequiredError", { defaultValue: "Title is required for this post type." })}</span>
                            </p>
                        )}
                        {postType === "standard" && title.trim().length > 0 && title.trim().length < 6 && (
                            <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 mt-0.5">
                                <FontAwesomeIcon icon={faTriangleExclamation} />
                                <span>{t('feed.titleMinLenError', { min: 6, current: title.trim().length })}</span>
                            </p>
                        )}
                        {title.trim().length > 200 && (
                            <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 mt-0.5">
                                <FontAwesomeIcon icon={faTriangleExclamation} />
                                <span>{t('feed.titleMaxLenError', { max: 200 })}</span>
                            </p>
                        )}
                    </div>

                    {postType === "link" && (
                        <div className="flex flex-col gap-2">
                            <label htmlFor="edit-post-link" className="text-sm font-semibold text-text">
                                {t("feed.link.urlLabel", { defaultValue: "Link URL" })}
                            </label>
                            <input
                                id="edit-post-link"
                                type="url"
                                value={linkUrl}
                                maxLength={2048}
                                onChange={(e) => setLinkUrl(e.target.value)}
                                placeholder={t("feed.link.urlPlaceholder", { defaultValue: "https://..." })}
                                className="w-full h-10 px-4 bg-surface-hover border border-border rounded-xl text-sm text-text placeholder:text-text-faint focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 transition-all"
                            />
                            {!parsedLink && (
                                <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 mt-0.5">
                                    <FontAwesomeIcon icon={faTriangleExclamation} />
                                    <span>{t("feed.link.invalidUrl", { defaultValue: "Enter a valid http(s) URL." })}</span>
                                </p>
                            )}
                            {parsedLink && <PostLinkEmbed url={parsedLink.url} compact />}
                        </div>
                    )}

                    <div className="flex flex-col gap-2">
                        <label htmlFor="edit-post-content" className="text-sm font-semibold text-text">
                            {t('feed.whatOnMind')}
                        </label>
                        <RichTextEditor
                            value={content}
                            onChange={setContent}
                            placeholder={t('feed.whatOnMind')}
                            minHeight="140px"
                        />
                        {!isTypedPost && content.trim().length > 0 && content.trim().length < 10 && (
                            <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 mt-0.5">
                                <FontAwesomeIcon icon={faTriangleExclamation} />
                                <span>{t('feed.contentMinLenError', { min: 10, current: content.trim().length })}</span>
                            </p>
                        )}
                        {content.trim().length > 10000 && (
                            <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 mt-0.5">
                                <FontAwesomeIcon icon={faTriangleExclamation} />
                                <span>{t('feed.contentMaxLenError', { max: 10000 })}</span>
                            </p>
                        )}
                    </div>

                    <AttachmentPicker
                        attachments={attachments}
                        onChange={setAttachments}
                    />

                    <div className="flex flex-col gap-2.5 pt-2 border-t border-border/80">
                        <label className="text-sm font-semibold text-text">{t('post.postSettings')}</label>

                        <div className="flex flex-col gap-2 bg-surface-hover/40 p-3.5 rounded-xl border border-border/60">
                            {/* 1. Cho phép bình luận */}
                            <SettingRow
                                variant="compact"
                                className="py-0.5"
                                title={
                                    <span className="flex items-center gap-2 text-xs font-semibold text-text">
                                        <FontAwesomeIcon icon={faComment} className="w-3.5 text-text-muted" />
                                        <span>{t('feed.allowComments')}</span>
                                    </span>
                                }
                                control={
                                    <Switch
                                        size="xs"
                                        checked={allowComments}
                                        onCheckedChange={setAllowComments}
                                        aria-label={t('feed.allowComments')}
                                    />
                                }
                            />

                            {/* 2. Cảnh báo Spoiler */}
                            <SettingRow
                                variant="compact"
                                className="py-0.5"
                                title={
                                    <span className="flex items-center gap-2 text-xs font-semibold text-text">
                                        <FontAwesomeIcon icon={faEyeSlash} className="w-3.5 text-amber-400" />
                                        <span>{t('feed.warningSpoiler')}</span>
                                    </span>
                                }
                                control={
                                    <Switch
                                        size="xs"
                                        checked={isSpoiler}
                                        onCheckedChange={setIsSpoiler}
                                        aria-label={t('feed.warningSpoiler')}
                                        className="data-[state=checked]:bg-amber-500"
                                    />
                                }
                            />

                            {/* 3. Cảnh báo 18+ (NSFW) */}
                            <SettingRow
                                variant="compact"
                                className="py-0.5"
                                title={
                                    <span className="flex items-center gap-2 text-xs font-semibold text-text">
                                        <FontAwesomeIcon icon={faTriangleExclamation} className="w-3.5 text-rose-400" />
                                        <span>{t('feed.warningNsfw')}</span>
                                    </span>
                                }
                                control={
                                    <Switch
                                        size="xs"
                                        checked={isNsfw}
                                        onCheckedChange={setIsNsfw}
                                        aria-label={t('feed.warningNsfw')}
                                        className="data-[state=checked]:bg-rose-500"
                                    />
                                }
                            />

                            {/* 4. Ghim bài viết (chỉ admin) */}
                            {isAdmin && (
                                <SettingRow
                                    variant="compact"
                                    className="py-0.5"
                                    title={
                                        <span className="flex items-center gap-2 text-xs font-semibold text-text">
                                            <FontAwesomeIcon icon={faThumbtack} className="w-3.5 text-text-muted" />
                                            <span>{t('feed.pinned')}</span>
                                        </span>
                                    }
                                    control={
                                        <Switch
                                            size="xs"
                                            checked={pinned}
                                            onCheckedChange={setPinned}
                                            aria-label={t('feed.pinned')}
                                        />
                                    }
                                />
                            )}
                        </div>
                    </div>
            </AppModal>
        </div>
    );
};
