import React, { useEffect, useRef, useState, useCallback } from "react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { getActiveMentionQuery } from "./mentionUtils";
import { MentionSuggestionsPopover } from "./MentionSuggestionsPopover";
import { useMentionCandidates, type MentionCandidate } from "./useMentionCandidates";
import { htmlToMarkdown, markdownToHtml } from "./markdownHtmlConverters";
import { RichTextToolbar } from "./RichTextToolbar";
import { escapeHtml, sanitizeUrl } from "@/shared/utils/sanitizeHtml";
import { useRegisterOverlay } from "@/shared/utils/overlayManager";

const BLOCK_CHILD_TAGS = new Set(["P", "DIV", "H1", "H2", "H3", "UL", "OL"]);

function findClosestAncestor(
    editor: HTMLElement,
    node: Node | null,
    tags: readonly string[]
): HTMLElement | null {
    let cur = node;
    while (cur && cur !== editor) {
        if (cur.nodeType === Node.ELEMENT_NODE && tags.includes((cur as HTMLElement).tagName.toLowerCase())) {
            return cur as HTMLElement;
        }
        cur = cur.parentNode;
    }
    return null;
}

function directChildContaining(parent: Node, target: Node | null): Node | null {
    let cur = target;
    while (cur && cur.parentNode !== parent) {
        cur = cur.parentNode;
    }
    return cur?.parentNode === parent ? cur : null;
}

/**
 * Unwraps the selected line(s) out of a blockquote because execCommand("formatBlock", "<p>")
 * nests <p> inside <blockquote> in Chromium/Firefox instead of exiting it.
 */
function unwrapSelectionFromBlockquote(editor: HTMLElement, selection: Selection): boolean {
    if (selection.rangeCount === 0) return false;
    const range = selection.getRangeAt(0);
    const bq = findClosestAncestor(editor, range.commonAncestorContainer, ["blockquote"]);
    if (!bq) return false;

    const savedStart = { node: range.startContainer, offset: range.startOffset };
    const savedEnd = { node: range.endContainer, offset: range.endOffset };
    const children: Node[] = Array.from(bq.childNodes);
    const hasBlockChildren = children.some(
        (n) => n.nodeType === Node.ELEMENT_NODE && BLOCK_CHILD_TAGS.has((n as HTMLElement).tagName)
    );

    if (!hasBlockChildren) {
        const p = document.createElement("p");
        children.forEach((child) => p.appendChild(child));
        if (p.childNodes.length === 0) p.appendChild(document.createElement("br"));
        bq.replaceWith(p);
        try {
            const nextRange = document.createRange();
            nextRange.setStart(savedStart.node, savedStart.offset);
            nextRange.setEnd(savedEnd.node, savedEnd.offset);
            selection.removeAllRanges();
            selection.addRange(nextRange);
        } catch {
            const nextRange = document.createRange();
            nextRange.setStart(p, 0);
            nextRange.collapse(true);
            selection.removeAllRanges();
            selection.addRange(nextRange);
        }
        return true;
    }

    const startChild = directChildContaining(bq, range.startContainer);
    const endChild = directChildContaining(bq, range.endContainer);
    const startIdx = startChild ? children.indexOf(startChild) : 0;
    const endIdx = endChild ? children.indexOf(endChild) : startIdx;
    const lo = Math.max(0, Math.min(startIdx, endIdx));
    const hi = Math.max(lo, Math.max(startIdx, endIdx));

    const beforeNodes = children.slice(0, lo);
    const targetNodes = children.slice(lo, hi + 1);
    const afterNodes = children.slice(hi + 1);

    const frag = document.createDocumentFragment();
    const appendQuoteChunk = (nodes: Node[]) => {
        const meaningful = nodes.filter(
            (n) => !(n.nodeType === Node.TEXT_NODE && (n.textContent ?? "") === "")
        );
        if (meaningful.length === 0) return;
        const chunkBq = document.createElement("blockquote");
        meaningful.forEach((n) => chunkBq.appendChild(n));
        frag.appendChild(chunkBq);
    };

    appendQuoteChunk(beforeNodes);

    const insertedTargets: Node[] = [];
    for (const node of targetNodes) {
        if (node.nodeType === Node.ELEMENT_NODE && BLOCK_CHILD_TAGS.has((node as HTMLElement).tagName)) {
            frag.appendChild(node);
            insertedTargets.push(node);
        } else {
            const p = document.createElement("p");
            p.appendChild(node);
            frag.appendChild(p);
            insertedTargets.push(p);
        }
    }

    appendQuoteChunk(afterNodes);
    bq.replaceWith(frag);

    try {
        const nextRange = document.createRange();
        nextRange.setStart(savedStart.node, savedStart.offset);
        nextRange.setEnd(savedEnd.node, savedEnd.offset);
        selection.removeAllRanges();
        selection.addRange(nextRange);
    } catch {
        const fallback = insertedTargets[0];
        if (fallback) {
            const nextRange = document.createRange();
            nextRange.setStart(fallback, 0);
            nextRange.collapse(true);
            selection.removeAllRanges();
            selection.addRange(nextRange);
        }
    }
    return true;
}

function unwrapInlineCode(editor: HTMLElement, selection: Selection): boolean {
    if (selection.rangeCount === 0) return false;
    const codeEl = findClosestAncestor(editor, selection.anchorNode, ["code"]);
    if (!codeEl) return false;

    const range = document.createRange();
    const parent = codeEl.parentNode;
    if (!parent) return false;

    const lastChild = codeEl.lastChild;
    while (codeEl.firstChild) {
        parent.insertBefore(codeEl.firstChild, codeEl);
    }
    parent.removeChild(codeEl);

    if (lastChild) {
        range.setStartAfter(lastChild);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
    }
    return true;
}

function isCurrentBlockEmpty(bq: HTMLElement, selection: Selection): boolean {
    const child = directChildContaining(bq, selection.anchorNode);
    if (!child) return (bq.textContent ?? "").trim() === "";
    if (child.nodeType === Node.ELEMENT_NODE && BLOCK_CHILD_TAGS.has((child as HTMLElement).tagName)) {
        return (child.textContent ?? "").trim() === "";
    }
    return (child.textContent ?? "").trim() === "";
}

export interface RichTextEditorProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    onAddImage?: () => void;
    onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
    minHeight?: string;
    className?: string;
    variant?: "default" | "seamless";
    showToolbar?: boolean;
}

export const RichTextEditor = ({
    value,
    onChange,
    placeholder,
    onAddImage,
    onKeyDown,
    minHeight = "200px",
    className = "",
    variant = "default",
    showToolbar = true,
}: RichTextEditorProps) => {
    const { t } = useTranslation();
    const effectivePlaceholder = placeholder ?? t("editor.placeholder");

    const editorRef = useRef<HTMLDivElement>(null);
    const lastValueRef = useRef<string | null>(null);

    // Active format states for Word-style toolbar buttons
    const [isBold, setIsBold] = useState(false);
    const [isItalic, setIsItalic] = useState(false);
    const [isStrike, setIsStrike] = useState(false);
    const [isUl, setIsUl] = useState(false);
    const [isOl, setIsOl] = useState(false);
    const [currentBlock, setCurrentBlock] = useState<string>("p");
    const [showMoreMenu, setShowMoreMenu] = useState(false);

    // @mention autocomplete state
    const [mentionQuery, setMentionQuery] = useState<string | null>(null);
    const [mentionActiveIdx, setMentionActiveIdx] = useState(0);
    const mentionNodeRef = useRef<{ node: Text; startOffset: number; endOffset: number } | null>(null);
    const { candidates: mentionCandidates, loading: mentionLoading } = useMentionCandidates(mentionQuery);

    const mentionResetKey = `${mentionQuery ?? ""}:${mentionCandidates.length}`;
    const [prevMentionResetKey, setPrevMentionResetKey] = useState(mentionResetKey);
    if (mentionResetKey !== prevMentionResetKey) {
        setPrevMentionResetKey(mentionResetKey);
        setMentionActiveIdx(0);
    }

    useRegisterOverlay({
        id: "rich-text-heading-menu",
        isOpen: showMoreMenu,
        onClose: () => setShowMoreMenu(false),
        priority: 120,
    });

    useRegisterOverlay({
        id: "rich-text-mention-popover",
        isOpen: mentionQuery !== null && mentionCandidates.length > 0,
        onClose: () => {
            setMentionQuery(null);
            mentionNodeRef.current = null;
        },
        priority: 125,
    });

    const detectMentionAtCaret = useCallback(() => {
        if (!editorRef.current || typeof window === "undefined") return;
        const selection = window.getSelection();
        if (!selection || !selection.isCollapsed || selection.rangeCount === 0) {
            setMentionQuery(null);
            mentionNodeRef.current = null;
            return;
        }
        const range = selection.getRangeAt(0);
        if (!editorRef.current.contains(range.startContainer)) {
            setMentionQuery(null);
            mentionNodeRef.current = null;
            return;
        }
        if (range.startContainer.nodeType !== Node.TEXT_NODE) {
            setMentionQuery(null);
            mentionNodeRef.current = null;
            return;
        }
        const textNode = range.startContainer as Text;
        const textContent = textNode.textContent || "";
        const active = getActiveMentionQuery(textContent, range.startOffset);
        if (active) {
            mentionNodeRef.current = {
                node: textNode,
                startOffset: active.startIndex,
                endOffset: active.endIndex,
            };
            setMentionQuery(active.query);
        } else {
            mentionNodeRef.current = null;
            setMentionQuery(null);
        }
    }, []);

    // Initialize & sync HTML content from Markdown value
    useEffect(() => {
        if (!editorRef.current) return;
        // Only update DOM on initial mount or when an external value change occurs
        if (value !== lastValueRef.current) {
            lastValueRef.current = value;
            const newHtml = markdownToHtml(value);
            if (editorRef.current.innerHTML !== newHtml) {
                editorRef.current.innerHTML = newHtml;
            }
        }
    }, [value]);

    // Check format states on cursor / selection change
    const updateActiveFormats = useCallback(() => {
        if (typeof document === "undefined") return;
        try {
            setIsBold(document.queryCommandState("bold"));
            setIsItalic(document.queryCommandState("italic"));
            setIsStrike(document.queryCommandState("strikeThrough"));
            setIsUl(document.queryCommandState("insertUnorderedList"));
            setIsOl(document.queryCommandState("insertOrderedList"));

            const selection = window.getSelection();
            if (selection && selection.rangeCount > 0 && editorRef.current) {
                let node: Node | null = selection.anchorNode;
                let foundBlock = "p";
                while (node && node !== editorRef.current) {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const tag = (node as HTMLElement).tagName.toLowerCase();
                        if (["h1", "h2", "h3", "blockquote"].includes(tag)) {
                            foundBlock = tag;
                            break;
                        }
                    }
                    node = node.parentNode;
                }
                setCurrentBlock(foundBlock);
            }
        } catch {
            // Ignore document state query errors
        }
    }, []);

    useEffect(() => {
        const handleSelectionChange = () => {
            updateActiveFormats();
        };
        document.addEventListener("selectionchange", handleSelectionChange);
        return () => {
            document.removeEventListener("selectionchange", handleSelectionChange);
        };
    }, [updateActiveFormats]);

    const handleInput = () => {
        if (!editorRef.current) return;
        const html = editorRef.current.innerHTML;
        const md = htmlToMarkdown(html);
        lastValueRef.current = md;
        onChange(md);
        updateActiveFormats();
        detectMentionAtCaret();
    };

    const handleSelectMention = (candidate: MentionCandidate) => {
        const info = mentionNodeRef.current;
        if (!info || !editorRef.current) return;
        const { node, startOffset, endOffset } = info;
        const currentText = node.textContent || "";
        const before = currentText.slice(0, startOffset);
        const after = currentText.slice(endOffset);
        const trailingSpace = after.startsWith(" ") ? "" : " ";
        const inserted = `@${candidate.username}${trailingSpace}`;
        node.textContent = `${before}${inserted}${after}`;

        const nextCaret = before.length + inserted.length;
        const selection = window.getSelection();
        if (selection) {
            const newRange = document.createRange();
            newRange.setStart(node, Math.min(nextCaret, node.textContent.length));
            newRange.collapse(true);
            selection.removeAllRanges();
            selection.addRange(newRange);
        }

        mentionNodeRef.current = null;
        setMentionQuery(null);
        handleInput();
    };

    const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (mentionQuery !== null && mentionCandidates.length > 0) {
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setMentionActiveIdx((prev) => (prev + 1) % mentionCandidates.length);
                return;
            }
            if (e.key === "ArrowUp") {
                e.preventDefault();
                setMentionActiveIdx((prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length);
                return;
            }
            if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                const chosen = mentionCandidates[mentionActiveIdx] || mentionCandidates[0];
                if (chosen) handleSelectMention(chosen);
                return;
            }
            if (e.key === "Escape") {
                e.preventDefault();
                setMentionQuery(null);
                mentionNodeRef.current = null;
                return;
            }
        }

        // Exit blockquote on Enter when the current quote line is empty
        if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && editorRef.current) {
            const selection = window.getSelection();
            if (selection && selection.isCollapsed && selection.rangeCount > 0) {
                const bq = findClosestAncestor(editorRef.current, selection.anchorNode, ["blockquote"]);
                if (bq && isCurrentBlockEmpty(bq, selection)) {
                    e.preventDefault();
                    unwrapSelectionFromBlockquote(editorRef.current, selection);
                    setCurrentBlock("p");
                    handleInput();
                    return;
                }
            }
        }

        onKeyDown?.(e);
    };

    const execCommand = (cmd: string, val: string | undefined = undefined) => {
        if (!editorRef.current) return;
        editorRef.current.focus();
        document.execCommand(cmd, false, val);
        handleInput();
    };

    const formatBlock = (tag: "p" | "h2" | "h3" | "blockquote") => {
        if (!editorRef.current) return;
        editorRef.current.focus();

        if (tag === "p") {
            const selection = window.getSelection();
            const unwrappedBq = selection ? unwrapSelectionFromBlockquote(editorRef.current, selection) : false;
            if (!unwrappedBq) {
                document.execCommand("formatBlock", false, "<p>");
                // Fallback if browser kept the heading element after formatBlock
                const curSelection = window.getSelection();
                const heading = curSelection
                    ? findClosestAncestor(editorRef.current, curSelection.anchorNode, ["h1", "h2", "h3"])
                    : null;
                if (heading) {
                    const p = document.createElement("p");
                    while (heading.firstChild) p.appendChild(heading.firstChild);
                    if (p.childNodes.length === 0) p.appendChild(document.createElement("br"));
                    heading.replaceWith(p);
                    const nextRange = document.createRange();
                    nextRange.setStart(p, 0);
                    nextRange.collapse(true);
                    curSelection?.removeAllRanges();
                    curSelection?.addRange(nextRange);
                }
            }
            setCurrentBlock("p");
            setShowMoreMenu(false);
            handleInput();
            return;
        }

        document.execCommand("formatBlock", false, `<${tag}>`);
        setCurrentBlock(tag);
        setShowMoreMenu(false);
        handleInput();
    };

    const handleClearFormatting = () => {
        if (!editorRef.current) return;
        editorRef.current.focus();
        document.execCommand("removeFormat", false);
        const selection = window.getSelection();
        if (selection) {
            unwrapInlineCode(editorRef.current, selection);
        }
        formatBlock("p");
    };

    // Smart paste: pasting a single URL over selected text turns it into a link without a prompt dialog
    const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;

        const text = e.clipboardData.getData("text/plain").trim();
        if (!text || /\s/.test(text) || !/^(https?:\/\/|www\.)/i.test(text)) return;

        const candidate = /^www\./i.test(text) ? `https://${text}` : text;
        const safeUrl = sanitizeUrl(candidate, false);
        if (!safeUrl) return;

        e.preventDefault();
        execCommand("createLink", safeUrl);
    };

    const handleInsertCode = () => {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) return;
        const selectedText = selection.toString();
        if (selectedText) {
            document.execCommand("insertHTML", false, `<code>${escapeHtml(selectedText)}</code>`);
            handleInput();
        } else {
            document.execCommand("insertHTML", false, `<code>code</code>`);
            handleInput();
        }
    };

    const isSeamless = variant === "seamless";

    return (
        <div
            className={`group/editor rich-text-editor-container flex flex-col w-full ${
                isSeamless
                    ? "bg-transparent"
                    : "rounded-xl border border-border/70 bg-surface-hover/30 focus-within:border-primary/50 overflow-hidden"
            } transition-colors ${className}`}
        >
            {showToolbar && (
                <RichTextToolbar
                    isSeamless={isSeamless}
                    currentBlock={currentBlock}
                    showMoreMenu={showMoreMenu}
                    isBold={isBold}
                    isItalic={isItalic}
                    isStrike={isStrike}
                    isUl={isUl}
                    isOl={isOl}
                    onToggleMoreMenu={() => setShowMoreMenu((prev) => !prev)}
                    onCloseMoreMenu={() => setShowMoreMenu(false)}
                    onFormatBlock={formatBlock}
                    onExecCommand={execCommand}
                    onInsertCode={handleInsertCode}
                    onClearFormatting={handleClearFormatting}
                    onAddImage={onAddImage}
                />
            )}

            {/* ================= 2. DIRECT IN-PLACE WYSIWYG CANVAS ================= */}
            <div className="relative flex-1 flex flex-col">
                <MentionSuggestionsPopover
                    query={mentionQuery}
                    candidates={mentionCandidates}
                    loading={mentionLoading}
                    activeIndex={mentionActiveIdx}
                    onSelect={handleSelectMention}
                    onHoverIndex={setMentionActiveIdx}
                    position="below"
                />
                <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="off"
                    onInput={handleInput}
                    onPaste={handlePaste}
                    onKeyUp={() => {
                        updateActiveFormats();
                        detectMentionAtCaret();
                    }}
                    onMouseUp={() => {
                        updateActiveFormats();
                        detectMentionAtCaret();
                    }}
                    onBlur={() => {
                        window.setTimeout(() => setMentionQuery(null), 150);
                    }}
                    onKeyDown={handleEditorKeyDown}
                    data-placeholder={effectivePlaceholder}
                    style={{ minHeight }}
                    className={`
                        rich-text-editor-canvas
                        w-full flex-1 max-h-[420px] overflow-y-auto
                        ${isSeamless ? "p-0 pt-3 pb-3 text-[15px] sm:text-base" : "p-3.5 text-sm"}
                        bg-transparent
                        focus:outline-none
                        text-text leading-relaxed select-text
                        empty:before:content-[attr(data-placeholder)] empty:before:text-text-faint/65 empty:before:pointer-events-none
                        [&_h1]:text-2xl [&_h1]:font-black [&_h1]:text-text [&_h1]:my-2
                        [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-text [&_h2]:my-1.5
                        [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-text [&_h3]:my-1
                        [&_blockquote]:border-l-2 [&_blockquote]:border-primary [&_blockquote]:pl-3.5 [&_blockquote]:my-2.5 [&_blockquote]:italic [&_blockquote]:text-text-muted
                        [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2 [&_ul]:space-y-1
                        [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2 [&_ol]:space-y-1
                        [&_li]:pl-1
                        [&_code]:font-mono [&_code]:bg-surface-hover [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-primary [&_code]:text-xs
                        [&_a]:text-primary [&_a]:underline [&_a]:hover:text-primary-hover
                        [&_p]:my-1.5
                    `}
                />
            </div>
        </div>
    );
};
