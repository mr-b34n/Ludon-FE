import React, { useState } from "react";
import { AppIcon } from "@/shared/components/ui/Icon";
import { Skeleton, Spinner, UserAvatar } from "@/shared/components/ui";
import { Pen, PaperPlaneRight, Heart, Trash, Warning, Check, X } from "@phosphor-icons/react";
import type { GuestbookComment } from "../../types";

const GUESTBOOK_MAX_LEN = 2000;

interface GuestbookTabProps {
    comments: GuestbookComment[];
    newCommentText: string;
    onChangeNewComment: (text: string) => void;
    onSubmit: (e: React.FormEvent) => void;
    onToggleLike?: (id: string) => void;
    onDeleteComment?: (id: string) => void;
    deletingCommentId?: string | null;
    isLoading?: boolean;
    isSubmitting?: boolean;
    isLoggedIn?: boolean;
    onRequireLogin?: () => void;
    displayName: string;
    t: (key: string, opts?: Record<string, unknown>) => string;
}

export const GuestbookTab = ({
    comments,
    newCommentText,
    onChangeNewComment,
    onSubmit,
    onDeleteComment,
    deletingCommentId = null,
    isLoading = false,
    isSubmitting = false,
    isLoggedIn = true,
    onRequireLogin,
    displayName,
    t,
}: GuestbookTabProps) => {
    const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

    const handleFormKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            if (newCommentText.trim().length >= 6 && newCommentText.trim().length <= GUESTBOOK_MAX_LEN && !isSubmitting) {
                e.preventDefault();
                onSubmit(e as unknown as React.FormEvent);
            }
        }
    };

    return (
        <div className="flex flex-col gap-5 animate-fade-in">
            {isLoggedIn ? (
                <form onSubmit={onSubmit} className="bg-surface rounded-2xl p-5 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm font-bold text-text">
                            <AppIcon icon={Pen} className="text-primary" />
                            <span>{t("profile.guestbookFormTitle", { name: displayName })}</span>
                        </div>
                        <span className="text-[11px] text-text-faint tabular-nums">
                            {newCommentText.length} / {GUESTBOOK_MAX_LEN}
                        </span>
                    </div>
                    <textarea
                        value={newCommentText}
                        onChange={(e) => onChangeNewComment(e.target.value)}
                        onKeyDown={handleFormKeyDown}
                        maxLength={GUESTBOOK_MAX_LEN}
                        rows={3}
                        placeholder={t("profile.guestbookPlaceholder")}
                        className="w-full px-4 py-3 rounded-xl bg-surface-inner text-text placeholder:text-text-faint text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none transition-all"
                    />
                    {newCommentText.trim().length > 0 && newCommentText.trim().length < 6 && (
                        <p className="text-xs text-gold-400 font-medium flex items-center gap-1.5 tabular-nums">
                            <AppIcon icon={Warning} />
                            <span>{t("profile.guestbookMinLenError", { min: 6, current: newCommentText.trim().length })}</span>
                        </p>
                    )}
                    <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-xs text-text-faint">{t("profile.guestbookHint")}</span>
                        <button
                            type="submit"
                            disabled={newCommentText.trim().length < 6 || newCommentText.length > GUESTBOOK_MAX_LEN || isSubmitting}
                            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs transition-colors cursor-pointer flex items-center gap-2 shrink-0"
                        >
                            {isSubmitting ? <Spinner size="xs" /> : <AppIcon icon={PaperPlaneRight} />}
                            <span>{t("profile.postComment")}</span>
                        </button>
                    </div>
                </form>
            ) : (
                <div className="bg-surface rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-sm text-text-muted">
                        <AppIcon icon={Pen} className="text-primary shrink-0" />
                        <span>{t("profile.guestbookLoginRequired", { defaultValue: "Đăng nhập để để lại lời nhắn trên sổ lưu bút." })}</span>
                    </div>
                    {onRequireLogin && (
                        <button
                            type="button"
                            onClick={onRequireLogin}
                            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-xs transition-colors cursor-pointer shrink-0"
                        >
                            {t("authenticate.loginNow", { defaultValue: "Đăng nhập ngay" })}
                        </button>
                    )}
                </div>
            )}

            {(isLoading || comments.length > 0) && (
                <div className="flex flex-col gap-3.5">
                    {isLoading ? (
                        <div className="flex flex-col gap-3.5 animate-fade-in">
                            {[1, 2, 3].map((i) => {
                                const fromRight = i % 2 === 0;
                                return (
                                    <div
                                        key={i}
                                        className={`flex items-start gap-3 w-full max-w-[92%] sm:max-w-[78%] ${
                                            fromRight ? "self-end flex-row-reverse" : "self-start"
                                        }`}
                                    >
                                        <Skeleton step={0} className="w-10 h-10 mt-0.5 rounded-full shrink-0" />
                                        <div className="flex flex-col gap-2 rounded-2xl px-4 py-3 bg-surface flex-1 min-w-[200px]">
                                            <div className="flex items-center justify-between gap-3">
                                                <Skeleton step={1} className="h-3.5 w-28 rounded" />
                                                <Skeleton step={2} className="h-3 w-12 rounded" />
                                            </div>
                                            <Skeleton step={2} className="h-3.5 w-full rounded" />
                                            <Skeleton step={3} className="h-3.5 w-4/5 rounded" />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        comments.map((c, idx) => {
                            const fromRight = idx % 2 === 1;
                            const isDeleting = deletingCommentId === c.id;
                            const isConfirming = confirmDeleteId === c.id;
                            return (
                                <div
                                    key={c.id}
                                    className={`flex items-start gap-3 max-w-[92%] sm:max-w-[78%] ${
                                        fromRight ? "self-end flex-row-reverse" : "self-start"
                                    }`}
                                >
                                    <UserAvatar
                                        src={c.avatar}
                                        name={c.author}
                                        className="w-10 h-10 mt-0.5 shrink-0"
                                        textClassName="text-sm"
                                    />
                                    <div
                                        className={`flex flex-col gap-1.5 min-w-0 rounded-2xl px-4 py-3 ${
                                            fromRight ? "bg-surface-inner rounded-tr-sm" : "bg-surface rounded-tl-sm"
                                        }`}
                                    >
                                        <div className={`flex items-center justify-between gap-3 ${fromRight ? "flex-row-reverse" : ""}`}>
                                            <div className={`flex items-center gap-2 ${fromRight ? "flex-row-reverse" : ""}`}>
                                                <h5 className="font-bold text-text text-sm">{c.author}</h5>
                                                <span className="text-[11px] text-text-faint tabular-nums">{c.date}</span>
                                            </div>
                                            {c.canDelete && onDeleteComment && (
                                                isConfirming ? (
                                                    <div className="flex items-center gap-1 shrink-0">
                                                        <button
                                                            type="button"
                                                            disabled={isDeleting}
                                                            onClick={() => {
                                                                setConfirmDeleteId(null);
                                                                onDeleteComment(c.id);
                                                            }}
                                                            title={t("common.confirm", { defaultValue: "Xác nhận xóa" })}
                                                            className="w-6 h-6 rounded-md bg-accent-500 text-white flex items-center justify-center text-xs hover:opacity-90 disabled:opacity-50 cursor-pointer"
                                                        >
                                                            {isDeleting ? <Spinner size="xs" /> : <AppIcon icon={Check} />}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            disabled={isDeleting}
                                                            onClick={() => setConfirmDeleteId(null)}
                                                            title={t("common.cancel", { defaultValue: "Hủy" })}
                                                            className="w-6 h-6 rounded-md bg-surface-hover text-text-muted hover:text-text flex items-center justify-center text-xs cursor-pointer"
                                                        >
                                                            <AppIcon icon={X} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        disabled={isDeleting}
                                                        onClick={() => setConfirmDeleteId(c.id)}
                                                        title={t("profile.deleteGuestbookTitle")}
                                                        className="text-text-faint hover:text-accent-400 disabled:opacity-45 text-xs transition-colors p-1 cursor-pointer"
                                                    >
                                                        {isDeleting ? <Spinner size="xs" /> : <AppIcon icon={Trash} />}
                                                    </button>
                                                )
                                            )}
                                        </div>
                                        <p className="text-sm text-text-muted leading-relaxed break-words">{c.content}</p>
                                        {c.likes > 0 && (
                                            <span
                                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-hover text-text-muted tabular-nums ${
                                                    fromRight ? "self-end" : "self-start"
                                                }`}
                                            >
                                                <AppIcon icon={Heart} className="text-accent-400" />
                                                <span>{c.likes}</span>
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
};
