import { useRef } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { useTranslation, type TranslateFn } from "@/shared/hooks/useTranslate";
import { useClickOutside } from "@/shared/hooks/useClickOutside";
import {
    TextB as faBold,
    TextItalic as faItalic,
    TextStrikethrough as faStrikethrough,
    ListBullets as faListUl,
    ListNumbers as faListOl,
    Quotes as faQuoteLeft,
    Link as faLink,
    Image as faImage,
    Code as faCode,
    Eraser as faEraser,
    CaretDown as faChevronDown,
} from "@phosphor-icons/react";

interface RichTextToolbarProps {
    isSeamless: boolean;
    currentBlock: string;
    showHeadingMenu: boolean;
    isBold: boolean;
    isItalic: boolean;
    isStrike: boolean;
    isUl: boolean;
    isOl: boolean;
    onToggleHeadingMenu: () => void;
    onCloseHeadingMenu: () => void;
    onFormatBlock: (tag: "h1" | "h2" | "h3" | "blockquote" | "p") => void;
    onExecCommand: (command: string, value?: string) => void;
    onInsertCode: () => void;
    onInsertLink: () => void;
    onAddImage?: () => void;
}

function getBlockLabel(block: string, t: TranslateFn) {
    switch (block) {
        case "h1":
            return t("editor.heading1");
        case "h2":
            return t("editor.heading2");
        case "h3":
            return t("editor.heading3");
        case "blockquote":
            return t("editor.quote");
        default:
            return t("editor.normalText");
    }
}

export function RichTextToolbar({
    isSeamless,
    currentBlock,
    showHeadingMenu,
    isBold,
    isItalic,
    isStrike,
    isUl,
    isOl,
    onToggleHeadingMenu,
    onCloseHeadingMenu,
    onFormatBlock,
    onExecCommand,
    onInsertCode,
    onInsertLink,
    onAddImage,
}: RichTextToolbarProps) {
    const { t } = useTranslation();
    const headingMenuRef = useRef<HTMLDivElement>(null);

    useClickOutside(headingMenuRef, onCloseHeadingMenu, showHeadingMenu);

    return (
        <div
            className={`flex items-center justify-between gap-1.5 py-1.5 ${
                isSeamless ? "px-0 bg-transparent border-b border-white/[0.08]" : "px-2.5 bg-[#141824]/90 border-b border-border/60"
            } text-text-muted select-none`}
        >
            <div className="flex items-center gap-1 flex-wrap">
                <div className="relative" ref={headingMenuRef}>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={onToggleHeadingMenu}
                        className="h-7 px-2.5 rounded-md flex items-center gap-1.5 hover:bg-surface-hover/80 hover:text-text text-xs font-semibold border border-transparent hover:border-border/40 transition-colors cursor-pointer"
                        title={t("editor.textStyle")}
                    >
                        <span>{getBlockLabel(currentBlock, t)}</span>
                        <FontAwesomeIcon weight="bold" icon={faChevronDown} className="text-[10px] text-text-faint" />
                    </button>

                    {showHeadingMenu && (
                        <div className="absolute left-0 top-full mt-1 z-50 min-w-[150px] bg-surface border border-border rounded-lg shadow-xl py-1 animate-fade-in flex flex-col text-xs font-medium">
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onFormatBlock("p")}
                                    className={`px-3 py-1.5 text-left hover:bg-surface-hover transition-colors ${currentBlock === "p" ? "text-primary font-bold bg-primary/10" : "text-text"}`}
                                >
                                    {t("editor.normalText")}
                                </button>
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onFormatBlock("h1")}
                                    className={`px-3 py-1.5 text-left hover:bg-surface-hover font-black text-sm transition-colors ${currentBlock === "h1" ? "text-primary font-bold bg-primary/10" : "text-text"}`}
                                >
                                    {t("editor.heading1Option")}
                                </button>
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onFormatBlock("h2")}
                                    className={`px-3 py-1.5 text-left hover:bg-surface-hover font-bold transition-colors ${currentBlock === "h2" ? "text-primary font-bold bg-primary/10" : "text-text"}`}
                                >
                                    {t("editor.heading2Option")}
                                </button>
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onFormatBlock("h3")}
                                    className={`px-3 py-1.5 text-left hover:bg-surface-hover font-semibold transition-colors ${currentBlock === "h3" ? "text-primary font-bold bg-primary/10" : "text-text"}`}
                                >
                                    {t("editor.heading3Option")}
                                </button>
                                <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => onFormatBlock("blockquote")}
                                    className={`px-3 py-1.5 text-left hover:bg-surface-hover italic transition-colors ${currentBlock === "blockquote" ? "text-primary font-bold bg-primary/10" : "text-text"}`}
                                >
                                    {t("editor.quoteOption")}
                                </button>
                            </div>
                    )}
                </div>

                <span className="w-[1px] h-3.5 bg-border/50 mx-0.5" />

                <div className="flex items-center gap-0.5">
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onExecCommand("bold")}
                        title={t("editor.bold")}
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors text-xs font-bold cursor-pointer ${
                            isBold
                                ? "bg-primary/20 text-primary border border-primary/30"
                                : "text-text-muted hover:bg-surface-hover hover:text-text border border-transparent"
                        }`}
                    >
                        <FontAwesomeIcon icon={faBold} />
                    </button>

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onExecCommand("italic")}
                        title={t("editor.italic")}
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors text-xs italic cursor-pointer ${
                            isItalic
                                ? "bg-primary/20 text-primary border border-primary/30"
                                : "text-text-muted hover:bg-surface-hover hover:text-text border border-transparent"
                        }`}
                    >
                        <FontAwesomeIcon icon={faItalic} />
                    </button>

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onExecCommand("strikeThrough")}
                        title={t("editor.strikethrough")}
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors text-xs cursor-pointer ${
                            isStrike
                                ? "bg-primary/20 text-primary border border-primary/30"
                                : "text-text-muted hover:bg-surface-hover hover:text-text border border-transparent"
                        }`}
                    >
                        <FontAwesomeIcon icon={faStrikethrough} />
                    </button>

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={onInsertCode}
                        title={t("editor.code")}
                        className="w-7 h-7 rounded-md flex items-center justify-center text-text-muted hover:bg-surface-hover hover:text-text transition-colors text-xs cursor-pointer border border-transparent"
                    >
                        <FontAwesomeIcon icon={faCode} />
                    </button>
                </div>

                <span className="w-[1px] h-3.5 bg-border/50 mx-0.5" />

                <div className="flex items-center gap-0.5">
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onExecCommand("insertUnorderedList")}
                        title={t("editor.bulletList")}
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors text-xs cursor-pointer ${
                            isUl
                                ? "bg-primary/20 text-primary border border-primary/30"
                                : "text-text-muted hover:bg-surface-hover hover:text-text border border-transparent"
                        }`}
                    >
                        <FontAwesomeIcon icon={faListUl} />
                    </button>

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onExecCommand("insertOrderedList")}
                        title={t("editor.numberedList")}
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors text-xs cursor-pointer ${
                            isOl
                                ? "bg-primary/20 text-primary border border-primary/30"
                                : "text-text-muted hover:bg-surface-hover hover:text-text border border-transparent"
                        }`}
                    >
                        <FontAwesomeIcon icon={faListOl} />
                    </button>

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onFormatBlock(currentBlock === "blockquote" ? "p" : "blockquote")}
                        title={t("editor.quoteOption")}
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors text-xs cursor-pointer ${
                            currentBlock === "blockquote"
                                ? "bg-primary/20 text-primary border border-primary/30"
                                : "text-text-muted hover:bg-surface-hover hover:text-text border border-transparent"
                        }`}
                    >
                        <FontAwesomeIcon icon={faQuoteLeft} />
                    </button>

                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={onInsertLink}
                        title={t("editor.insertLink")}
                        className="w-7 h-7 rounded-md flex items-center justify-center text-text-muted hover:bg-surface-hover hover:text-text transition-colors text-xs cursor-pointer border border-transparent"
                    >
                        <FontAwesomeIcon icon={faLink} />
                    </button>

                    {onAddImage && (
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={onAddImage}
                            title={t("editor.addImage")}
                            className="w-7 h-7 rounded-md flex items-center justify-center text-primary/80 hover:text-primary hover:bg-primary/10 transition-colors text-xs cursor-pointer border border-transparent"
                        >
                            <FontAwesomeIcon icon={faImage} />
                        </button>
                    )}
                </div>
            </div>

            <div className="flex items-center gap-1">
                <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                        onExecCommand("removeFormat");
                        onFormatBlock("p");
                    }}
                    title={t("editor.clearFormatting")}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-text-faint hover:text-amber-400 hover:bg-surface-hover transition-colors text-xs cursor-pointer border border-transparent"
                >
                    <FontAwesomeIcon icon={faEraser} />
                </button>
            </div>
        </div>
    );
}
