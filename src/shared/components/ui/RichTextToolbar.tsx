import { useRef } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import {
    TextB as faBold,
    TextItalic as faItalic,
    TextStrikethrough as faStrikethrough,
    ListBullets as faListUl,
    ListNumbers as faListOl,
    Quotes as faQuoteLeft,
    Image as faImage,
    Code as faCode,
    Eraser as faEraser,
    DotsThree as faMore,
    TextHTwo as faH2,
    TextHThree as faH3,
} from "@phosphor-icons/react";

interface RichTextToolbarProps {
    isSeamless: boolean;
    currentBlock: string;
    showMoreMenu: boolean;
    isBold: boolean;
    isItalic: boolean;
    isStrike: boolean;
    isUl: boolean;
    isOl: boolean;
    onToggleMoreMenu: () => void;
    onCloseMoreMenu: () => void;
    onFormatBlock: (tag: "h2" | "h3" | "blockquote" | "p") => void;
    onExecCommand: (command: string, value?: string) => void;
    onInsertCode: () => void;
    onClearFormatting: () => void;
    onAddImage?: () => void;
}

const iconBtnBase =
    "w-8 h-8 rounded-md flex items-center justify-center transition-colors text-[15px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70";
const iconBtnInactive = "text-text-muted hover:bg-surface-hover hover:text-text";
const iconBtnActive = "bg-primary/15 text-primary ring-1 ring-primary/30";
const menuItemBase =
    "w-full px-3 py-2 text-left flex items-center gap-2.5 text-xs transition-colors cursor-pointer hover:bg-surface-hover focus-visible:outline-none focus-visible:bg-surface-hover";

export function RichTextToolbar({
    isSeamless,
    currentBlock,
    showMoreMenu,
    isBold,
    isItalic,
    isStrike,
    isUl,
    isOl,
    onToggleMoreMenu,
    onCloseMoreMenu,
    onFormatBlock,
    onExecCommand,
    onInsertCode,
    onClearFormatting,
    onAddImage,
}: RichTextToolbarProps) {
    const { t } = useTranslation();
    const moreMenuRef = useRef<HTMLDivElement>(null);

    useClickOutside(moreMenuRef, onCloseMoreMenu, showMoreMenu);

    const hasSecondaryActive = isStrike || isOl || currentBlock === "h2" || currentBlock === "h3" || currentBlock === "blockquote";

    return (
        <div
            className={`flex items-center justify-between gap-2 py-1.5 transition-colors ${
                isSeamless
                    ? "px-0 bg-transparent border-b border-border/60 group-focus-within/editor:border-primary/40"
                    : "px-2.5 bg-surface-hover/40 border-b border-border/60"
            } text-text-muted select-none`}
        >
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onExecCommand("bold")}
                    title={t("editor.bold")}
                    aria-label={t("editor.bold")}
                    aria-pressed={isBold}
                    className={`${iconBtnBase} font-bold ${isBold ? iconBtnActive : iconBtnInactive}`}
                >
                    <FontAwesomeIcon icon={faBold} />
                </button>

                <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onExecCommand("italic")}
                    title={t("editor.italic")}
                    aria-label={t("editor.italic")}
                    aria-pressed={isItalic}
                    className={`${iconBtnBase} italic ${isItalic ? iconBtnActive : iconBtnInactive}`}
                >
                    <FontAwesomeIcon icon={faItalic} />
                </button>

                <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onExecCommand("insertUnorderedList")}
                    title={t("editor.bulletList")}
                    aria-label={t("editor.bulletList")}
                    aria-pressed={isUl}
                    className={`${iconBtnBase} ${isUl ? iconBtnActive : iconBtnInactive}`}
                >
                    <FontAwesomeIcon icon={faListUl} />
                </button>

                <div className="relative" ref={moreMenuRef}>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={onToggleMoreMenu}
                        title={t("editor.moreFormatting", { defaultValue: "More formatting" })}
                        aria-label={t("editor.moreFormatting", { defaultValue: "More formatting" })}
                        aria-haspopup="menu"
                        aria-expanded={showMoreMenu}
                        className={`${iconBtnBase} ${showMoreMenu || hasSecondaryActive ? iconBtnActive : iconBtnInactive}`}
                    >
                        <FontAwesomeIcon weight="bold" icon={faMore} className="text-[15px]" />
                    </button>

                    {showMoreMenu && (
                        <div
                            role="menu"
                            aria-label={t("editor.moreFormatting", { defaultValue: "More formatting" })}
                            className="absolute left-0 top-full mt-1 z-50 min-w-[176px] bg-surface border border-border rounded-lg shadow-xl py-1 animate-fade-in flex flex-col"
                        >
                            <button
                                type="button"
                                role="menuitem"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => onFormatBlock(currentBlock === "h2" ? "p" : "h2")}
                                className={`${menuItemBase} font-bold ${currentBlock === "h2" ? "text-primary bg-primary/10" : "text-text"}`}
                            >
                                <FontAwesomeIcon icon={faH2} className="text-sm text-text-muted" />
                                <span>{t("editor.heading2Option")}</span>
                            </button>
                            <button
                                type="button"
                                role="menuitem"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => onFormatBlock(currentBlock === "h3" ? "p" : "h3")}
                                className={`${menuItemBase} font-semibold ${currentBlock === "h3" ? "text-primary bg-primary/10" : "text-text"}`}
                            >
                                <FontAwesomeIcon icon={faH3} className="text-sm text-text-muted" />
                                <span>{t("editor.heading3Option")}</span>
                            </button>
                            <button
                                type="button"
                                role="menuitem"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => onFormatBlock(currentBlock === "blockquote" ? "p" : "blockquote")}
                                className={`${menuItemBase} ${currentBlock === "blockquote" ? "text-primary bg-primary/10 font-semibold" : "text-text"}`}
                            >
                                <FontAwesomeIcon icon={faQuoteLeft} className="text-xs text-text-muted" />
                                <span>{t("editor.quoteOption")}</span>
                            </button>

                            <div className="my-1 border-t border-border/60" />

                            <button
                                type="button"
                                role="menuitem"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                    onExecCommand("strikeThrough");
                                    onCloseMoreMenu();
                                }}
                                className={`${menuItemBase} ${isStrike ? "text-primary bg-primary/10 font-semibold" : "text-text"}`}
                            >
                                <FontAwesomeIcon icon={faStrikethrough} className="text-xs text-text-muted" />
                                <span>{t("editor.strikethrough")}</span>
                            </button>
                            <button
                                type="button"
                                role="menuitem"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                    onExecCommand("insertOrderedList");
                                    onCloseMoreMenu();
                                }}
                                className={`${menuItemBase} ${isOl ? "text-primary bg-primary/10 font-semibold" : "text-text"}`}
                            >
                                <FontAwesomeIcon icon={faListOl} className="text-xs text-text-muted" />
                                <span>{t("editor.numberedList")}</span>
                            </button>
                            <button
                                type="button"
                                role="menuitem"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                    onInsertCode();
                                    onCloseMoreMenu();
                                }}
                                className={`${menuItemBase} text-text`}
                            >
                                <FontAwesomeIcon icon={faCode} className="text-xs text-text-muted" />
                                <span>{t("editor.code")}</span>
                            </button>

                            <div className="my-1 border-t border-border/60" />

                            <button
                                type="button"
                                role="menuitem"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={onClearFormatting}
                                className={`${menuItemBase} text-text-muted hover:text-amber-600 dark:hover:text-amber-400`}
                            >
                                <FontAwesomeIcon icon={faEraser} className="text-xs" />
                                <span>{t("editor.clearFormatting")}</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {onAddImage && (
                <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={onAddImage}
                    title={t("editor.addImage")}
                    aria-label={t("editor.addImage")}
                    className="h-8 px-2.5 rounded-md flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                >
                    <FontAwesomeIcon icon={faImage} className="text-[15px] text-primary" />
                    <span className="hidden sm:inline">{t("editor.addImage")}</span>
                </button>
            )}
        </div>
    );
}
