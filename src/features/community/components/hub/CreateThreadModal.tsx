import { useTranslation } from "@/shared/hooks/useTranslate";
import { useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { FilterChips } from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { Pen as faPen, Images as faImages, Link as faLink } from "@phosphor-icons/react";
import { useAuthStore } from "@/features/auth";
import type { PostType } from "./CommunityHubFeed";

interface CreateThreadModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (threadData: { title: string; category?: string; content: string; type?: PostType }) => void;
    communityName: string;
}

export const CreateThreadModal = ({
    isOpen,
    onClose,
    onSubmit,
    communityName,
}: CreateThreadModalProps) => {
    const { t } = useTranslation();
    const [title, setTitle] = useState("");
    const [type, setType] = useState<PostType>("discussion");
    const [content, setContent] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;
        if (!useAuthStore.getState().requireVerifiedEmail(t("hub.verifyEmailCreateThread"))) return;

        setIsSubmitting(true);
        setTimeout(() => {
            onSubmit({ title: title.trim(), category: "general", content: content.trim(), type });
            setTitle("");
            setContent("");
            setType("discussion");
            setIsSubmitting(false);
            onClose();
        }, 300);
    };

    const typeOptions: Array<{ id: PostType; label: string }> = [
        { id: "discussion", label: t("hub.postTypeDiscussion") },
        { id: "question", label: t("hub.postTypeQuestion") },
        { id: "guide", label: t("hub.postTypeGuide") },
        { id: "showcase", label: t("hub.postTypeShowcase") },
        { id: "poll", label: t("hub.postTypePoll") },
        { id: "event", label: t("hub.postTypeEvent") },
    ];

    return (
        <AppModal
            isOpen={isOpen}
            onClose={onClose}
            title={t("hub.createPostInTitle", { name: communityName })}
            icon={<FontAwesomeIcon icon={faPen} className="text-primary text-xs" />}
            maxWidth="lg"
            footer={
                <>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl border border-border/60 hover:bg-surface-hover text-xs font-bold text-text-muted hover:text-text cursor-pointer transition-colors"
                    >
                        {t('hub.createthreadmodal_261')}
                    </button>
                    <button
                        type="submit"
                        form="create-thread-form"
                        disabled={isSubmitting}
                        className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold cursor-pointer shadow-xs transition-colors disabled:opacity-50"
                    >
                        {isSubmitting
                            ? (t('hub.createthreadmodal_262'))
                            : (t('hub.createthreadmodal_263'))}
                    </button>
                </>
            }
        >
            <form id="create-thread-form" onSubmit={handleSubmit} className="space-y-3.5">
                {/* Post Type Selector */}
                <div className="space-y-1">
                    <label className="text-xs font-bold text-text block">
                        {t('hub.createthreadmodal_255')}
                    </label>
                    <FilterChips<PostType>
                        items={typeOptions}
                        value={type}
                        onChange={setType}
                        layout="grid"
                        columns={3}
                        ariaLabel={t('hub.createthreadmodal_255')}
                    />
                </div>

                {/* Title */}
                <div className="space-y-1">
                    <label className="text-xs font-bold text-text block">
                        {t('hub.createthreadmodal_256')}
                    </label>
                    <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={t('hub.createthreadmodal_257')}
                        className="w-full bg-surface-inner border border-divider-primary rounded-xl px-3 py-2 text-xs text-text placeholder:text-text-faint focus:outline-none focus:border-primary"
                    />
                </div>

                {/* Content */}
                <div className="space-y-1">
                    <label className="text-xs font-bold text-text block">
                        {t('hub.createthreadmodal_259')}
                    </label>
                    <textarea
                        rows={5}
                        required
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder={t('hub.createthreadmodal_260')}
                        className="w-full bg-surface-inner border border-divider-primary rounded-xl px-3 py-2 text-xs text-text placeholder:text-text-faint focus:outline-none focus:border-primary resize-y"
                    />
                </div>

                <div className="flex items-center gap-2 pt-1">
                    <button
                        type="button"
                        className="px-2.5 py-1 rounded-lg border border-divider-primary text-xs font-semibold text-text-muted hover:text-text cursor-pointer flex items-center gap-1.5"
                    >
                        <FontAwesomeIcon icon={faImages} className="text-[11px]" />
                        <span>{t("hub.attachImage")}</span>
                    </button>
                    <button
                        type="button"
                        className="px-2.5 py-1 rounded-lg border border-divider-primary text-xs font-semibold text-text-muted hover:text-text cursor-pointer flex items-center gap-1.5"
                    >
                        <FontAwesomeIcon icon={faLink} className="text-[11px]" />
                        <span>{t("hub.attachLink")}</span>
                    </button>
                </div>
            </form>
        </AppModal>
    );
};

