import { useTranslation } from "@/shared/hooks/useTranslate";
import { useState, useCallback } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { ConfirmDialog, Spinner, Badge } from "@/shared/components/ui";
import { ArrowUp as faArrowUp, ArrowDown as faArrowDown, NotePencil as faPenToSquare, Trash as faTrashCan, Plus as faPlus, Check as faCheck, X as faXmark, CheckCircle as faCircleCheck, Info as faCircleInfo, FloppyDisk as faFloppyDisk, Warning as faTriangleExclamation } from "@phosphor-icons/react";
import { useUpdateCommunityMutation } from "@/shared/api/useQueries";
import { parseCommunityRules, useTimedToast } from "../../utils/communityHelpers";

export interface CommunityRule {
    id: string;
    title: string;
    description: string;
}

interface CommunityManageRulesProps {
    communityId?: string;
    communityName: string;
    initialRules?: string;
}

const MAX_RULES_JSON_LENGTH = 2000;

export const CommunityManageRules = ({
    communityId,
    communityName,
    initialRules,
}: CommunityManageRulesProps) => {
    const { t } = useTranslation();
    const updateCommunityMutation = useUpdateCommunityMutation();

    const parseInitialRules = useCallback((): CommunityRule[] => {
        const parsed = parseCommunityRules(initialRules);
        if (parsed && parsed.length > 0) {
            return parsed;
        }
        return [
            {
                id: "rule-1",
                title: t('hub.communitymanagerules_170'),
                description: t('hub.communitymanagerules_171'),
            },
            {
                id: "rule-2",
                title: t('hub.communitymanagerules_172'),
                description: t('hub.communitymanagerules_173'),
            },
            {
                id: "rule-3",
                title: t('hub.communitymanagerules_174'),
                description: t('hub.communitymanagerules_175'),
            },
            {
                id: "rule-4",
                title: t('hub.communitymanagerules_176'),
                description: t('hub.communitymanagerules_177'),
            },
            {
                id: "rule-5",
                title: t('hub.communitymanagerules_178'),
                description: t('hub.communitymanagerules_179'),
            },
        ];
    }, [initialRules, t]);

    const [rules, setRules] = useState<CommunityRule[]>(parseInitialRules);
    const [prevInitialRules, setPrevInitialRules] = useState(initialRules);
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

    if (initialRules !== prevInitialRules) {
        setPrevInitialRules(initialRules);
        if (initialRules) {
            setRules(parseInitialRules());
            setHasUnsavedChanges(false);
        }
    }

    // Inline edit state
    const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
    const [editTitle, setEditTitle] = useState("");
    const [editDescription, setEditDescription] = useState("");

    // Inline add state
    const [isAddingNew, setIsAddingNew] = useState(false);
    const [newTitle, setNewTitle] = useState("");
    const [newDescription, setNewDescription] = useState("");
    const [pendingDeleteRule, setPendingDeleteRule] = useState<{ id: string; title: string } | null>(null);

    const { message: toastMessage, isError: toastIsError, showToast, clearToast } = useTimedToast(3000);

    const handlePersistRules = async (rulesToSave: CommunityRule[]) => {
        if (!communityId) return;
        const serialized = JSON.stringify(rulesToSave);
        if (serialized.length > MAX_RULES_JSON_LENGTH) {
            showToast(
                t("hub.toastRulesTooLong", {
                    defaultValue: `Nội dung nội quy vượt quá giới hạn ${MAX_RULES_JSON_LENGTH} ký tự (${serialized.length}/${MAX_RULES_JSON_LENGTH}). Vui lòng rút gọn bớt.`,
                }),
                true
            );
            return;
        }
        try {
            await updateCommunityMutation.mutateAsync({
                id: communityId,
                data: { rules: serialized },
            });
            setHasUnsavedChanges(false);
            showToast(t("hub.toastRulesSaved"));
        } catch {
            showToast(t("hub.toastRulesSaveFailed"), true);
        }
    };

    // Reorder Handlers
    const handleMoveUp = (index: number) => {
        if (index === 0) return;
        setRules((prev) => {
            const copy = [...prev];
            const temp = copy[index - 1];
            copy[index - 1] = copy[index];
            copy[index] = temp;
            return copy;
        });
        setHasUnsavedChanges(true);
        showToast(t('hub.communitymanagerules_180'));
    };

    const handleMoveDown = (index: number) => {
        if (index === rules.length - 1) return;
        setRules((prev) => {
            const copy = [...prev];
            const temp = copy[index + 1];
            copy[index + 1] = copy[index];
            copy[index] = temp;
            return copy;
        });
        setHasUnsavedChanges(true);
        showToast(t('hub.communitymanagerules_181'));
    };

    // Edit Handlers
    const startEditing = (rule: CommunityRule) => {
        setEditingRuleId(rule.id);
        setEditTitle(rule.title);
        setEditDescription(rule.description);
        setIsAddingNew(false);
    };

    const saveEditing = (id: string) => {
        if (!editTitle.trim()) {
            showToast(t("hub.ruleTitleRequired", { defaultValue: "Vui lòng nhập tiêu đề nội quy." }), true);
            return;
        }
        setRules((prev) =>
            prev.map((r) =>
                r.id === id
                    ? { ...r, title: editTitle.trim(), description: editDescription.trim() }
                    : r
            )
        );
        setEditingRuleId(null);
        setHasUnsavedChanges(true);
        showToast(t('hub.communitymanagerules_182'));
    };

    const cancelEditing = () => {
        setEditingRuleId(null);
    };

    // Delete Handler
    const handleDeleteRule = (id: string, title: string) => {
        setPendingDeleteRule({ id, title });
    };

    const handleConfirmDeleteRule = () => {
        if (!pendingDeleteRule) return;
        const { id } = pendingDeleteRule;
        setPendingDeleteRule(null);
        setRules((prev) => prev.filter((r) => r.id !== id));
        setHasUnsavedChanges(true);
        showToast(t('hub.communitymanagerules_183'));
    };

    // Add Handler
    const handleAddRule = () => {
        if (!newTitle.trim()) {
            showToast(t("hub.ruleTitleRequired", { defaultValue: "Vui lòng nhập tiêu đề nội quy." }), true);
            return;
        }
        const newRuleItem: CommunityRule = {
            id: `rule-${Date.now()}`,
            title: newTitle.trim(),
            description: newDescription.trim(),
        };
        setRules((prev) => [...prev, newRuleItem]);
        setNewTitle("");
        setNewDescription("");
        setIsAddingNew(false);
        setHasUnsavedChanges(true);
        showToast(t('hub.communitymanagerules_184'));
    };

    return (
        <div className="w-full flex flex-col gap-5 animate-fade-in text-text select-none">
            {/* Toast Feedback */}
            {toastMessage && (
                <div
                    className={`p-3 border rounded-xl text-xs font-semibold flex items-center justify-between shadow-xs ${
                        toastIsError
                            ? "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                            : "bg-primary/10 border-primary/30 text-primary"
                    }`}
                >
                    <div className="flex items-center gap-2">
                        <FontAwesomeIcon icon={toastIsError ? faTriangleExclamation : faCircleCheck} className="text-sm" />
                        <span>{toastMessage}</span>
                    </div>
                    <button
                        type="button"
                        onClick={clearToast}
                        className="text-text-muted hover:text-text cursor-pointer"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                </div>
            )}

            {/* HEADER */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/50">
                <div>
                    <h2 className="text-lg font-extrabold text-text">
                        {t("hub.manageRulesTitle")}
                    </h2>
                    <p className="text-xs text-text-muted mt-0.5">
                        {t("hub.manageRulesDesc", { name: communityName })}
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    {hasUnsavedChanges && (
                        <Badge variant="warning">
                            {t("hub.unsavedChangesBadge", { defaultValue: "Chưa lưu" })}
                        </Badge>
                    )}
                    <button
                        type="button"
                        onClick={() => handlePersistRules(rules)}
                        disabled={updateCommunityMutation.isPending}
                        className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-xs font-semibold text-white flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                        title={t("hub.saveRulesTooltip")}
                    >
                        {updateCommunityMutation.isPending ? (
                            <Spinner size="xs" />
                        ) : (
                            <FontAwesomeIcon icon={faFloppyDisk} className="text-xs" />
                        )}
                        <span>{t("hub.saveRulesBtn")}</span>
                    </button>
                    {!isAddingNew && (
                        <button
                            type="button"
                            onClick={() => {
                                setIsAddingNew(true);
                                setEditingRuleId(null);
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-surface hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <FontAwesomeIcon icon={faPlus} className="text-xs" />
                            <span>{t('hub.communitymanagerules_185')}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* ORDERED RULES LIST (Inline Editing, Reorder Up/Down, Delete) */}
            <div className="flex flex-col gap-3">
                {rules.map((rule, idx) => {
                    const ruleNumber = String(idx + 1).padStart(2, "0");
                    const isEditing = editingRuleId === rule.id;

                    return (
                        <div
                            key={rule.id}
                            className={`p-4 rounded-2xl border transition-colors ${
                                isEditing
                                    ? "bg-surface border-primary/60 shadow-lg"
                                    : "bg-surface-inner/60 hover:bg-surface-inner border-border/60"
                            }`}
                        >
                            {isEditing ? (
                                /* INLINE EDITING FORM */
                                <div className="flex flex-col gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-sm font-extrabold text-primary tabular-nums">
                                            {ruleNumber}
                                        </span>
                                        <input
                                            type="text"
                                            value={editTitle}
                                            onChange={(e) => setEditTitle(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === "Enter") {
                                                    e.preventDefault();
                                                    saveEditing(rule.id);
                                                } else if (e.key === "Escape") {
                                                    cancelEditing();
                                                }
                                            }}
                                            placeholder={t('hub.communitymanagerules_186')}
                                            className="flex-1 h-9 px-3 rounded-xl bg-surface-inner border border-border/70 text-xs font-semibold text-text focus:outline-none focus:border-primary/70"
                                        />
                                    </div>

                                    <textarea
                                        value={editDescription}
                                        onChange={(e) => setEditDescription(e.target.value)}
                                        rows={2}
                                        placeholder={t('hub.communitymanagerules_187')}
                                        className="w-full p-3 rounded-xl bg-surface-inner border border-border/70 text-xs text-text-muted focus:outline-none focus:border-primary/70 resize-none"
                                    />

                                    <div className="flex items-center justify-end gap-2">
                                        <button
                                            type="button"
                                            onClick={cancelEditing}
                                            className="px-3.5 py-1.5 rounded-xl bg-surface-inner hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text-muted cursor-pointer transition-colors"
                                        >
                                            {t('hub.communitymanagerules_188')}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => saveEditing(rule.id)}
                                            className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                                        >
                                            <FontAwesomeIcon icon={faCheck} className="text-xs" />
                                            <span>{t('hub.communitymanagerules_189')}</span>
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                /* NORMAL VIEW OF RULE ROW */
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-start gap-3.5 min-w-0">
                                        <span className="text-base font-extrabold text-primary/85 shrink-0 select-none tabular-nums">
                                            {ruleNumber}
                                        </span>
                                        <div className="flex flex-col min-w-0">
                                            <h4 className="text-sm font-bold text-text">
                                                {rule.title}
                                            </h4>
                                            {rule.description && (
                                                <p className="text-xs text-text-muted mt-1 leading-relaxed">
                                                    {rule.description}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Actions: Up, Down, Edit, Delete */}
                                    <div className="flex items-center gap-1 shrink-0">
                                        <button
                                            type="button"
                                            disabled={idx === 0}
                                            onClick={() => handleMoveUp(idx)}
                                            title={t('hub.communitymanagerules_190')}
                                            className="w-8 h-8 rounded-lg hover:bg-surface disabled:opacity-30 disabled:cursor-not-allowed text-text-faint hover:text-text flex items-center justify-center transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faArrowUp} className="text-xs" />
                                        </button>

                                        <button
                                            type="button"
                                            disabled={idx === rules.length - 1}
                                            onClick={() => handleMoveDown(idx)}
                                            title={t('hub.communitymanagerules_191')}
                                            className="w-8 h-8 rounded-lg hover:bg-surface disabled:opacity-30 disabled:cursor-not-allowed text-text-faint hover:text-text flex items-center justify-center transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faArrowDown} className="text-xs" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => startEditing(rule)}
                                            title={t('hub.communitymanagerules_192')}
                                            className="w-8 h-8 rounded-lg hover:bg-surface text-text-faint hover:text-primary flex items-center justify-center transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faPenToSquare} className="text-xs" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleDeleteRule(rule.id, rule.title)}
                                            title={t('hub.communitymanagerules_193')}
                                            className="w-8 h-8 rounded-lg hover:bg-rose-500/12 text-text-faint hover:text-rose-500 flex items-center justify-center transition-colors cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faTrashCan} className="text-xs" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}

                {/* INLINE ADD NEW RULE FORM */}
                {isAddingNew && (
                    <div className="p-4 rounded-2xl border border-primary/50 bg-surface-inner flex flex-col gap-3 animate-fade-in shadow-md">
                        <div className="flex items-center gap-2.5">
                            <span className="text-sm font-extrabold text-primary tabular-nums">
                                {String(rules.length + 1).padStart(2, "0")}
                            </span>
                            <input
                                type="text"
                                value={newTitle}
                                onChange={(e) => setNewTitle(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleAddRule();
                                    } else if (e.key === "Escape") {
                                        setIsAddingNew(false);
                                    }
                                }}
                                placeholder={t('hub.communitymanagerules_194')}
                                className="flex-1 h-9 px-3 rounded-xl bg-surface border border-border/70 text-xs font-semibold text-text focus:outline-none focus:border-primary/70"
                                autoFocus
                            />
                        </div>

                        <textarea
                            value={newDescription}
                            onChange={(e) => setNewDescription(e.target.value)}
                            rows={2}
                            placeholder={t('hub.communitymanagerules_195')}
                            className="w-full p-3 rounded-xl bg-surface border border-border/70 text-xs text-text-muted focus:outline-none focus:border-primary/70 resize-none"
                        />

                        <div className="flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setIsAddingNew(false)}
                                className="px-3.5 py-1.5 rounded-xl bg-surface hover:bg-surface-hover border border-border/60 text-xs font-semibold text-text-muted cursor-pointer transition-colors"
                            >
                                {t('hub.communitymanagerules_196')}
                            </button>
                            <button
                                type="button"
                                onClick={handleAddRule}
                                className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                            >
                                <FontAwesomeIcon icon={faCheck} className="text-xs" />
                                <span>{t('hub.communitymanagerules_197')}</span>
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Information Notice */}
            <div className="p-3.5 bg-surface-inner/40 border border-border/50 rounded-2xl text-xs text-text-faint flex items-start gap-2.5">
                <FontAwesomeIcon icon={faCircleInfo} className="text-primary mt-0.5 text-xs shrink-0" />
                <p className="leading-relaxed">
                    {t('hub.communitymanagerules_198')}
                </p>
            </div>

            <ConfirmDialog
                isOpen={pendingDeleteRule !== null}
                onClose={() => setPendingDeleteRule(null)}
                onConfirm={handleConfirmDeleteRule}
                title={t('hub.communitymanagerules_193')}
                description={
                    pendingDeleteRule
                        ? t("hub.confirmDeleteRule", { title: pendingDeleteRule.title })
                        : undefined
                }
                confirmLabel={t('hub.communitymanagerules_193')}
                cancelLabel={t('hub.communitymanagerules_188')}
                variant="danger"
            />
        </div>
    );
};
