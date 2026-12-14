import React, { useRef, useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import {
    Image as faImage,
    Smiley as faFaceSmile,
    Warning as faTriangleExclamation,
} from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import {
    getActiveMentionQuery,
    insertMentionIntoText,
    type ActiveMentionMatch,
} from "@/shared/components/ui/mentionUtils";
import { MentionSuggestionsPopover } from "@/shared/components/ui/MentionSuggestionsPopover";
import {
    useMentionCandidates,
    type MentionCandidate,
} from "@/shared/components/ui/useMentionCandidates";
import EmojiBox from "@/shared/components/ui/EmojiBox";
import {
    CommentImageInput,
    CommentImagePreview,
} from "./CommentImageAttachment";
import type { useCommentImageAttachment } from "./useCommentImageAttachment";

export const COMMENT_MIN_LENGTH = 1;
export const COMMENT_MAX_LENGTH = 1000;

export interface CommentComposerProps {
    value: string;
    onChange: (value: string) => void;
    onSubmit: () => void | Promise<void>;
    onCancel?: () => void;
    placeholder: string;
    submitLabel: string;
    imageAttachment: ReturnType<typeof useCommentImageAttachment>;
    autoFocus?: boolean;
    isSubmitting?: boolean;
    rows?: number;
    isMainComposer?: boolean;
    textareaClassName?: string;
    containerClassName?: string;
}

export const CommentComposer = ({
    value,
    onChange,
    onSubmit,
    onCancel,
    placeholder,
    submitLabel,
    imageAttachment,
    autoFocus = false,
    isSubmitting = false,
    rows = 1,
    isMainComposer = false,
    textareaClassName = "text-sm sm:text-[15px]",
    containerClassName = "bg-surface hover:bg-surface-hover/30 border border-border/80 rounded-xl p-3 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary/20 shadow-[0_2px_10px_rgba(0,0,0,0.02)]",
}: CommentComposerProps) => {
    const { t } = useTranslation();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const [showEmoji, setShowEmoji] = useState(false);
    const [mention, setMention] = useState<ActiveMentionMatch | null>(null);
    const [mentionIdx, setMentionIdx] = useState(0);

    const { candidates: mentionCandidates, loading: mentionLoading } = useMentionCandidates(
        mention ? mention.query : null
    );

    const activeMentionIdx = mentionIdx < mentionCandidates.length ? mentionIdx : 0;
    const trimmedLen = value.trim().length;
    const canSubmit =
        !isSubmitting &&
        (trimmedLen >= COMMENT_MIN_LENGTH || (trimmedLen === 0 && !!imageAttachment.previewUrl)) &&
        trimmedLen <= COMMENT_MAX_LENGTH;

    const handleSelectMention = (candidate: MentionCandidate) => {
        if (!mention) return;
        const { nextText, nextCursorPos } = insertMentionIntoText(
            value,
            mention.startIndex,
            mention.endIndex,
            candidate.username
        );
        onChange(nextText);
        setMention(null);
        setMentionIdx(0);
        requestAnimationFrame(() => {
            if (textareaRef.current) {
                textareaRef.current.focus();
                textareaRef.current.setSelectionRange(nextCursorPos, nextCursorPos);
            }
        });
    };

    const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const val = e.target.value;
        onChange(val);
        setMention(getActiveMentionQuery(val, e.target.selectionStart ?? val.length));
        setMentionIdx(0);
        e.target.style.height = "auto";
        e.target.style.height = `${e.target.scrollHeight}px`;
    };

    const handleSubmitClick = async () => {
        if (!canSubmit) return;
        await onSubmit();
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
    };

    const handleInsertEmoji = (char: string) => {
        const el = textareaRef.current;
        if (el) {
            const start = el.selectionStart ?? value.length;
            const end = el.selectionEnd ?? value.length;
            const nextValue = value.slice(0, start) + char + value.slice(end);
            const nextCaret = start + char.length;
            onChange(nextValue);
            setShowEmoji(false);
            requestAnimationFrame(() => {
                if (textareaRef.current) {
                    textareaRef.current.focus();
                    textareaRef.current.setSelectionRange(nextCaret, nextCaret);
                    textareaRef.current.style.height = "auto";
                    textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
                }
            });
            return;
        }
        onChange(value + char);
        setShowEmoji(false);
    };

    return (
        <div className={`relative flex flex-col flex-1 gap-2 transition-all duration-200 ${containerClassName}`}>
            <MentionSuggestionsPopover
                query={mention ? mention.query : null}
                candidates={mentionCandidates}
                loading={mentionLoading}
                activeIndex={activeMentionIdx}
                onSelect={handleSelectMention}
                onHoverIndex={setMentionIdx}
                position="above"
            />
            <textarea
                ref={textareaRef}
                value={value}
                onChange={handleInput}
                onKeyUp={(e) => {
                    const target = e.currentTarget;
                    setMention(getActiveMentionQuery(target.value, target.selectionStart ?? target.value.length));
                }}
                onBlur={() => {
                    window.setTimeout(() => setMention(null), 150);
                }}
                onKeyDown={(e) => {
                    if (mention && mentionCandidates.length > 0) {
                        if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setMentionIdx((prev) => (prev + 1) % mentionCandidates.length);
                            return;
                        }
                        if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setMentionIdx((prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length);
                            return;
                        }
                        if (e.key === "Enter" || e.key === "Tab") {
                            e.preventDefault();
                            const chosen = mentionCandidates[activeMentionIdx] || mentionCandidates[0];
                            if (chosen) handleSelectMention(chosen);
                            return;
                        }
                        if (e.key === "Escape") {
                            e.preventDefault();
                            e.stopPropagation();
                            setMention(null);
                            return;
                        }
                    }
                    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        if (canSubmit) {
                            void handleSubmitClick();
                        }
                    }
                }}
                placeholder={placeholder}
                disabled={isSubmitting}
                data-main-comment-input={isMainComposer ? "true" : undefined}
                className={`w-full bg-transparent text-text placeholder:text-text-faint resize-none overflow-hidden focus:outline-none ${rows > 1 ? "min-h-[48px]" : "min-h-[24px]"} disabled:opacity-60 ${textareaClassName}`}
                rows={rows}
                autoFocus={autoFocus}
            />

            <CommentImageInput inputRef={imageAttachment.inputRef} onSelect={imageAttachment.handleSelect} />

            {imageAttachment.previewUrl && (
                <CommentImagePreview url={imageAttachment.previewUrl} onRemove={imageAttachment.clear} />
            )}
            {imageAttachment.error && (
                <p className="text-xs text-rose-500 font-medium">{imageAttachment.error}</p>
            )}

            {trimmedLen > 0 && trimmedLen < COMMENT_MIN_LENGTH && (
                <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 mt-0.5">
                    <FontAwesomeIcon icon={faTriangleExclamation} />
                    <span>{t("comment.minLenError", { min: COMMENT_MIN_LENGTH, current: trimmedLen })}</span>
                </p>
            )}
            {trimmedLen > COMMENT_MAX_LENGTH && (
                <p className="text-xs text-amber-500 font-medium flex items-center gap-1.5 mt-0.5">
                    <FontAwesomeIcon icon={faTriangleExclamation} />
                    <span>{t("comment.maxLenError", { max: COMMENT_MAX_LENGTH })}</span>
                </p>
            )}

            <div className="flex flex-row justify-between items-center gap-2 pt-2 border-t border-border/60">
                <div className="flex flex-row items-center gap-1">
                    <button
                        type="button"
                        onClick={imageAttachment.openPicker}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:bg-surface-hover hover:text-primary transition-colors cursor-pointer"
                        title={t("comment.attachImage")}
                    >
                        <FontAwesomeIcon icon={faImage} className="text-sm" />
                    </button>
                    <div className="relative">
                        <button
                            type="button"
                            data-emoji-toggle
                            onClick={() => setShowEmoji((prev) => !prev)}
                            className="w-8 h-8 rounded-full flex items-center justify-center text-text-muted hover:bg-surface-hover hover:text-primary transition-colors cursor-pointer"
                            title={t("post.addEmoji")}
                        >
                            <FontAwesomeIcon icon={faFaceSmile} className="text-sm" />
                        </button>
                        <EmojiBox
                            isOpen={showEmoji}
                            onClose={() => setShowEmoji(false)}
                            onSelect={(_id, char) => {
                                handleInsertEmoji(char);
                            }}
                        />
                    </div>
                </div>

                <div className="flex flex-row gap-2">
                    {onCancel && (
                        <button
                            type="button"
                            onClick={onCancel}
                            className="px-3 py-1 rounded-full text-xs font-semibold text-text-muted hover:bg-surface-hover transition-colors cursor-pointer"
                        >
                            {t("comment.cancel")}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => void handleSubmitClick()}
                        disabled={!canSubmit}
                        className={`${onCancel ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-sm"} rounded-full font-bold transition-colors ${
                            canSubmit
                                ? "bg-primary text-white hover:bg-primary-hover cursor-pointer"
                                : "bg-surface-hover text-text-faint cursor-not-allowed"
                        }`}
                    >
                        {submitLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};
