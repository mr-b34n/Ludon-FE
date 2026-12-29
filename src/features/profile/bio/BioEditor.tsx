import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { TextB as faBold, TextItalic as faItalic, TextStrikethrough as faStrikethrough, TextAlignLeft as faAlignLeft, TextAlignCenter as faAlignCenter, TextAlignRight as faAlignRight, TextT as faFont, CaretDown as faChevronDown, Sparkle as faWandMagicSparkles } from "@phosphor-icons/react";
import type { BioDocument, BioSpan, BioFont, BioColor, BioAlign, BioPreset } from "./types";
import { loadAllBioFonts } from "./fonts";
import {
    BIO_FONTS,
    BIO_COLORS,
    BIO_ALIGNMENTS,
    BIO_PRESETS,
    MAX_BIO_CHAR_LIMIT,
} from "./constants";
import {
    parseBio,
    serializeBio,
    getBioCharacterCount,
    bioDocumentToHtml,
    domToBioDocument,
    getSelectionOffsets,
    restoreSelectionInContainer,
    applyFormattingToDocument,
    deleteSelectionFromDocument,
    splitBlockAtSelection,
    mergeBlockWithPrevious,
    type SelectionOffsets,
    type BioFormatPatch,
} from "./utils";

interface BioEditorProps {
    value?: string;
    onChange: (serialized: string) => void;
    placeholder?: string;
}

export const BioEditor: React.FC<BioEditorProps> = ({
    value,
    onChange,
    placeholder,
}) => {
    const { t } = useTranslation();
    const resolvedPlaceholder = placeholder ?? t("profile.bio.editorPlaceholder");
    // Current parsed document
    const [, setDoc] = useState<BioDocument>(() => parseBio(value));
    const [charCount, setCharCount] = useState<number>(() => getBioCharacterCount(parseBio(value)));

    // Ref to prevent self-triggered prop updates from resetting DOM innerHTML
    const isSelfUpdatingRef = useRef(false);

    // Load specialty bio fonts only when editor is opened
    useEffect(() => {
        loadAllBioFonts();
    }, []);

    // Refs
    const containerRef = useRef<HTMLDivElement>(null);
    const editorRef = useRef<HTMLDivElement>(null);
    const toolbarRef = useRef<HTMLDivElement>(null);
    const presetContainerRef = useRef<HTMLDivElement>(null);

    // Track external value changes during render (pure state update, no ref/DOM access)
    const [prevValue, setPrevValue] = useState(value);
    if (value !== prevValue) {
        setPrevValue(value);
        const next = parseBio(value);
        setDoc(next);
        setCharCount(getBioCharacterCount(next));
    }

    // Floating contextual toolbar state
    const [isToolbarOpen, setIsToolbarOpen] = useState(false);
    const [toolbarPos, setToolbarPos] = useState({ top: 0, left: 0 });
    const [activeOffsets, setActiveOffsets] = useState<SelectionOffsets | null>(null);

    // Active formatting states on current selection
    const [isBoldActive, setIsBoldActive] = useState(false);
    const [isItalicActive, setIsItalicActive] = useState(false);
    const [isStrikeActive, setIsStrikeActive] = useState(false);
    const [activeFont, setActiveFont] = useState<BioFont>("inter");
    const [activeColor, setActiveColor] = useState<BioColor>("default");
    const [activeAlign, setActiveAlign] = useState<BioAlign>("left");

    // Submenu popovers in toolbar
    const [fontMenuOpen, setFontMenuOpen] = useState(false);
    const [colorMenuOpen, setColorMenuOpen] = useState(false);
    const [alignMenuOpen, setAlignMenuOpen] = useState(false);
    const [presetMenuOpen, setPresetMenuOpen] = useState(false);

    const isOverLimit = charCount > MAX_BIO_CHAR_LIMIT;

    // Synchronize DOM with external value changes (skip self-triggered updates to preserve caret)
    const isFirstMount = useRef(true);
    useEffect(() => {
        if (isFirstMount.current) {
            isFirstMount.current = false;
            if (editorRef.current) {
                editorRef.current.innerHTML = bioDocumentToHtml(parseBio(value));
            }
            return;
        }
        if (isSelfUpdatingRef.current) {
            isSelfUpdatingRef.current = false;
            return;
        }
        if (editorRef.current) {
            editorRef.current.innerHTML = bioDocumentToHtml(parseBio(value));
        }
    }, [value]);

    // Update active toolbar formatting from selection
    const updateActiveFormatStates = useCallback((currentDoc: BioDocument, offsets: SelectionOffsets) => {
        let allBold = true;
        let allItalic = true;
        let allStrike = true;
        let primaryFont: BioFont = "inter";
        let primaryColor: BioColor = "default";
        let primaryAlign: BioAlign = "left";
        let foundSpan = false;

        const startBlock = currentDoc.blocks[offsets.startBlockIdx];
        if (startBlock?.align) {
            primaryAlign = startBlock.align;
        }

        for (let bIdx = offsets.startBlockIdx; bIdx <= offsets.endBlockIdx; bIdx++) {
            const block = currentDoc.blocks[bIdx];
            if (!block) continue;

            const blockTextLen = block.spans.reduce((acc, s) => acc + s.text.length, 0);
            const bStart = bIdx === offsets.startBlockIdx ? offsets.startOffset : 0;
            const bEnd = bIdx === offsets.endBlockIdx ? offsets.endOffset : blockTextLen;

            let currentPos = 0;
            for (const span of block.spans) {
                const sLen = span.text.length;
                const sStart = currentPos;
                const sEnd = currentPos + sLen;
                currentPos += sLen;

                if (sEnd <= bStart || sStart >= bEnd) continue;

                if (!foundSpan) {
                    primaryFont = span.font || "inter";
                    primaryColor = span.color || "default";
                    foundSpan = true;
                }

                if (!span.bold) allBold = false;
                if (!span.italic) allItalic = false;
                if (!span.strikethrough) allStrike = false;
            }
        }

        setIsBoldActive(foundSpan && allBold);
        setIsItalicActive(foundSpan && allItalic);
        setIsStrikeActive(foundSpan && allStrike);
        setActiveFont(primaryFont);
        setActiveColor(primaryColor);
        setActiveAlign(primaryAlign);
    }, []);

    // Update floating toolbar position and visibility based on window selection
    const updateSelectionToolbar = useCallback(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
            setIsToolbarOpen(false);
            setFontMenuOpen(false);
            setColorMenuOpen(false);
            setAlignMenuOpen(false);
            return;
        }

        const range = sel.getRangeAt(0);
        const text = range.toString();
        if (!text || !text.trim()) {
            setIsToolbarOpen(false);
            return;
        }

        const editorEl = editorRef.current;
        const containerEl = containerRef.current;
        if (!editorEl || !containerEl || !editorEl.contains(range.commonAncestorContainer)) {
            setIsToolbarOpen(false);
            return;
        }

        const offsets = getSelectionOffsets(editorEl);
        if (!offsets) {
            setIsToolbarOpen(false);
            return;
        }

        setActiveOffsets(offsets);

        // Update active states
        if (editorRef.current) {
            const currentDoc = domToBioDocument(editorRef.current);
            updateActiveFormatStates(currentDoc, offsets);
        }

        // Calculate fixed viewport position for createPortal
        const rangeRect = range.getBoundingClientRect();
        if (rangeRect.bottom < 0 || rangeRect.top > window.innerHeight) {
            setIsToolbarOpen(false);
            setFontMenuOpen(false);
            setColorMenuOpen(false);
            setAlignMenuOpen(false);
            return;
        }
        const toolbarEstimatedWidth = 280;
        const toolbarEstimatedHeight = 42;

        // Position directly above the selected text in viewport coordinates
        let top = rangeRect.top - toolbarEstimatedHeight - 10;
        let left = rangeRect.left + rangeRect.width / 2 - toolbarEstimatedWidth / 2;

        // Flip below if too close to viewport top (< 60px)
        if (top < 60) {
            top = rangeRect.bottom + 10;
        }

        // Clamp horizontally within viewport
        const maxLeft = Math.max(10, window.innerWidth - toolbarEstimatedWidth - 12);
        left = Math.max(12, Math.min(maxLeft, left));

        setToolbarPos({ top, left });
        setIsToolbarOpen(true);
    }, [updateActiveFormatStates]);

    // Listen to selectionchange, scroll, and resize
    useEffect(() => {
        const handleSelection = () => {
            updateSelectionToolbar();
        };

        const handleScrollOrResize = () => {
            const sel = window.getSelection();
            if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
                updateSelectionToolbar();
            }
        };

        document.addEventListener("selectionchange", handleSelection);
        window.addEventListener("scroll", handleScrollOrResize, true);
        window.addEventListener("resize", handleScrollOrResize);

        return () => {
            document.removeEventListener("selectionchange", handleSelection);
            window.removeEventListener("scroll", handleScrollOrResize, true);
            window.removeEventListener("resize", handleScrollOrResize);
        };
    }, [updateSelectionToolbar]);

    // Close menus on outside click or Escape
    useEffect(() => {
        const handleMouseDownOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (toolbarRef.current && !toolbarRef.current.contains(target)) {
                setFontMenuOpen(false);
                setColorMenuOpen(false);
                setAlignMenuOpen(false);
            }
            if (presetContainerRef.current && !presetContainerRef.current.contains(target)) {
                setPresetMenuOpen(false);
            }
        };
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setFontMenuOpen(false);
                setColorMenuOpen(false);
                setAlignMenuOpen(false);
                setPresetMenuOpen(false);
            }
        };
        document.addEventListener("mousedown", handleMouseDownOutside);
        document.addEventListener("keydown", handleEscape);
        return () => {
            document.removeEventListener("mousedown", handleMouseDownOutside);
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    // Live typing handler: keeps DOM intact, extracts BioDocument, updates charCount, notifies parent
    const handleInput = () => {
        if (!editorRef.current) return;
        const nextDoc = domToBioDocument(editorRef.current);
        const count = getBioCharacterCount(nextDoc);
        setCharCount(count);
        setDoc(nextDoc);
        isSelfUpdatingRef.current = true;
        onChange(serializeBio(nextDoc));
    };

    // Strip external HTML on paste so contentEditable keeps clean BioDocument blocks
    const handlePaste = (e: React.ClipboardEvent) => {
        const pasted = e.clipboardData?.getData("text/plain");
        if (pasted === undefined || !editorRef.current) return;
        e.preventDefault();

        const normalized = pasted.replace(/\r\n?/g, "\n");
        const lines = normalized.split("\n");
        const currentDoc = domToBioDocument(editorRef.current);
        const offsets = getSelectionOffsets(editorRef.current);

        if (!offsets) {
            document.execCommand("insertText", false, normalized.replace(/\n+/g, " "));
            handleInput();
            return;
        }

        const { newDoc: baseDoc, collapsedOffsets } = deleteSelectionFromDocument(currentDoc, offsets);
        const bIdx = Math.min(Math.max(0, collapsedOffsets.startBlockIdx), baseDoc.blocks.length - 1);
        const targetBlock = baseDoc.blocks[bIdx];
        const charOffset = collapsedOffsets.startOffset;

        // Split targetBlock spans at charOffset
        const beforeSpans: BioSpan[] = [];
        const afterSpans: BioSpan[] = [];
        let cursor = 0;
        let insertStyle = { font: "inter" as BioFont, color: "default" as BioColor, bold: false, italic: false, strikethrough: false };

        for (const span of targetBlock.spans) {
            const len = span.text.length;
            if (cursor <= charOffset && charOffset <= cursor + len) {
                insertStyle = {
                    font: span.font || "inter",
                    color: span.color || "default",
                    bold: Boolean(span.bold),
                    italic: Boolean(span.italic),
                    strikethrough: Boolean(span.strikethrough),
                };
            }
            if (cursor + len <= charOffset) {
                beforeSpans.push({ ...span });
            } else if (cursor >= charOffset) {
                afterSpans.push({ ...span });
            } else {
                const splitAt = charOffset - cursor;
                const left = span.text.slice(0, splitAt);
                const right = span.text.slice(splitAt);
                if (left) beforeSpans.push({ ...span, text: left });
                if (right) afterSpans.push({ ...span, text: right });
            }
            cursor += len;
        }

        const updatedBlocks = [...baseDoc.blocks];
        if (lines.length === 1) {
            const middleSpan = { text: lines[0], ...insertStyle };
            const combined = [...beforeSpans, middleSpan, ...afterSpans].filter((s) => s.text.length > 0);
            updatedBlocks.splice(bIdx, 1, {
                ...targetBlock,
                spans: combined.length > 0 ? combined : [{ text: "", ...insertStyle }],
            });
        } else {
            const insertedBlocks = lines.map((line, idx) => {
                if (idx === 0) {
                    const spans = [...beforeSpans, ...(line ? [{ text: line, ...insertStyle }] : [])];
                    return { type: "paragraph" as const, align: targetBlock.align || "left", spans: spans.length > 0 ? spans : [{ text: "", ...insertStyle }] };
                }
                if (idx === lines.length - 1) {
                    const spans = [...(line ? [{ text: line, ...insertStyle }] : []), ...afterSpans];
                    return { type: "paragraph" as const, align: targetBlock.align || "left", spans: spans.length > 0 ? spans : [{ text: "", ...insertStyle }] };
                }
                return { type: "paragraph" as const, align: targetBlock.align || "left", spans: [{ text: line, ...insertStyle }] };
            });
            updatedBlocks.splice(bIdx, 1, ...insertedBlocks);
        }

        const nextDoc: BioDocument = { version: 1, blocks: updatedBlocks };
        const caretBlockIdx = bIdx + (lines.length - 1);
        const caretOffset = lines.length === 1 ? charOffset + lines[0].length : lines[lines.length - 1].length;
        const nextSelection: SelectionOffsets = {
            startBlockIdx: caretBlockIdx,
            startOffset: caretOffset,
            endBlockIdx: caretBlockIdx,
            endOffset: caretOffset,
        };

        isSelfUpdatingRef.current = true;
        editorRef.current.innerHTML = bioDocumentToHtml(nextDoc);
        restoreSelectionInContainer(editorRef.current, nextSelection);
        setDoc(nextDoc);
        setCharCount(getBioCharacterCount(nextDoc));
        onChange(serializeBio(nextDoc));
        setIsToolbarOpen(false);
    };

    // Apply formatting patch to the current selection in place
    const applyPatch = (patch: BioFormatPatch) => {
        if (!editorRef.current || !activeOffsets) return;

        // Parse freshest state from DOM
        const currentDoc = domToBioDocument(editorRef.current);
        const newDoc = applyFormattingToDocument(currentDoc, activeOffsets, patch);

        // Update DOM HTML
        editorRef.current.innerHTML = bioDocumentToHtml(newDoc);

        // Restore user selection
        restoreSelectionInContainer(editorRef.current, activeOffsets);

        // Update model and propagate
        setDoc(newDoc);
        const count = getBioCharacterCount(newDoc);
        setCharCount(count);
        isSelfUpdatingRef.current = true;
        onChange(serializeBio(newDoc));

        // Refresh formatting states
        updateActiveFormatStates(newDoc, activeOffsets);
    };

    // Formatting action handlers
    const handleToggleBold = () => {
        applyPatch({ bold: !isBoldActive });
    };

    const handleToggleItalic = () => {
        applyPatch({ italic: !isItalicActive });
    };

    const handleToggleStrike = () => {
        applyPatch({ strikethrough: !isStrikeActive });
    };

    const handleSelectFont = (font: BioFont) => {
        applyPatch({ font });
        setFontMenuOpen(false);
    };

    const handleSelectColor = (color: BioColor) => {
        applyPatch({ color });
        setColorMenuOpen(false);
    };

    const handleSelectAlign = (align: BioAlign) => {
        applyPatch({ align });
        setAlignMenuOpen(false);
    };

    // Keyboard shortcuts & Enter/Backspace block navigation
    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (!editorRef.current) return;

        if (e.key === "Enter") {
            e.preventDefault();
            const currentDoc = domToBioDocument(editorRef.current);
            const offsets = getSelectionOffsets(editorRef.current) || {
                startBlockIdx: Math.max(0, currentDoc.blocks.length - 1),
                startOffset: 0,
                endBlockIdx: Math.max(0, currentDoc.blocks.length - 1),
                endOffset: 0,
            };

            const { newDoc, newSelection } = splitBlockAtSelection(currentDoc, offsets);

            isSelfUpdatingRef.current = true;
            editorRef.current.innerHTML = bioDocumentToHtml(newDoc);
            restoreSelectionInContainer(editorRef.current, newSelection);

            setDoc(newDoc);
            setCharCount(getBioCharacterCount(newDoc));
            onChange(serializeBio(newDoc));

            setIsToolbarOpen(false);
            return;
        }

        if (e.key === "Backspace") {
            const offsets = getSelectionOffsets(editorRef.current);
            if (
                offsets &&
                offsets.startBlockIdx > 0 &&
                offsets.startOffset === 0 &&
                offsets.startBlockIdx === offsets.endBlockIdx &&
                offsets.startOffset === offsets.endOffset
            ) {
                e.preventDefault();
                const currentDoc = domToBioDocument(editorRef.current);
                const mergeResult = mergeBlockWithPrevious(currentDoc, offsets);
                if (mergeResult) {
                    const { newDoc, newSelection } = mergeResult;

                    isSelfUpdatingRef.current = true;
                    editorRef.current.innerHTML = bioDocumentToHtml(newDoc);
                    restoreSelectionInContainer(editorRef.current, newSelection);

                    setDoc(newDoc);
                    setCharCount(getBioCharacterCount(newDoc));
                    onChange(serializeBio(newDoc));

                    setIsToolbarOpen(false);
                    return;
                }
            }
        }

        if (e.metaKey || e.ctrlKey) {
            const key = e.key.toLowerCase();
            if (key === "b") {
                e.preventDefault();
                handleToggleBold();
            } else if (key === "i") {
                e.preventDefault();
                handleToggleItalic();
            } else if (key === "u") {
                e.preventDefault();
                handleToggleStrike();
            }
        }
    };

    // Apply a style preset directly to the editor
    const handleApplyPreset = (preset: BioPreset) => {
        setDoc(preset.document);
        const count = getBioCharacterCount(preset.document);
        setCharCount(count);
        if (editorRef.current) {
            editorRef.current.innerHTML = bioDocumentToHtml(preset.document);
        }
        isSelfUpdatingRef.current = true;
        onChange(serializeBio(preset.document));
        setPresetMenuOpen(false);
        setIsToolbarOpen(false);
    };

    const activeFontMeta = useMemo(() => {
        return BIO_FONTS.find((f) => f.value === activeFont) || BIO_FONTS[0];
    }, [activeFont]);

    const activeColorMeta = useMemo(() => {
        return BIO_COLORS.find((c) => c.value === activeColor) || BIO_COLORS[0];
    }, [activeColor]);

    const shouldOpenUpwards = toolbarPos.top + 240 > (typeof window !== "undefined" ? window.innerHeight : 800);

    return (
        <div
            ref={containerRef}
            className="relative overflow-visible z-10 w-full bg-surface-inner p-3.5 rounded-xl ring-1 ring-primary/35 group focus-within:ring-2 focus-within:ring-primary/60 transition-[background-color,color,border-color]"
        >
            {/* ── SELECTION-BASED CONTEXTUAL FLOATING TOOLBAR (Rendered into document.body to prevent clipping by any parent div) ── */}
            {isToolbarOpen && typeof document !== "undefined" && createPortal(
                <div
                    ref={toolbarRef}
                    style={{
                        position: "fixed",
                        top: `${toolbarPos.top}px`,
                        left: `${toolbarPos.left}px`,
                        zIndex: 99999,
                    }}
                    className="flex items-center gap-1 px-1.5 py-1 rounded-xl bg-surface ring-1 ring-border-subtle shadow-2xl backdrop-blur-md animate-fade-in text-xs font-semibold select-none"
                    onMouseDown={(e) => {
                        // Prevent losing text selection when clicking anywhere inside the toolbar
                        e.preventDefault();
                    }}
                >
                    {/* Bold */}
                    <button
                        type="button"
                        onClick={handleToggleBold}
                        title={t("profile.bio.boldTooltip")}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-[background-color,color,border-color] cursor-pointer ${
                            isBoldActive
                                ? "bg-primary text-white shadow-sm"
                                : "text-text-muted hover:text-text hover:bg-surface-hover"
                        }`}
                    >
                        <FontAwesomeIcon icon={faBold} className="text-xs" />
                    </button>

                    {/* Italic */}
                    <button
                        type="button"
                        onClick={handleToggleItalic}
                        title={t("profile.bio.italicTooltip")}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-[background-color,color,border-color] cursor-pointer ${
                            isItalicActive
                                ? "bg-primary text-white shadow-sm"
                                : "text-text-muted hover:text-text hover:bg-surface-hover"
                        }`}
                    >
                        <FontAwesomeIcon icon={faItalic} className="text-xs" />
                    </button>

                    {/* Strikethrough */}
                    <button
                        type="button"
                        onClick={handleToggleStrike}
                        title={t("profile.bio.strikeTooltip")}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-[background-color,color,border-color] cursor-pointer ${
                            isStrikeActive
                                ? "bg-primary text-white shadow-sm"
                                : "text-text-muted hover:text-text hover:bg-surface-hover"
                        }`}
                    >
                        <FontAwesomeIcon icon={faStrikethrough} className="text-xs" />
                    </button>

                    <div className="w-px h-4 bg-border-subtle mx-0.5" />

                    {/* Font Dropdown (Aa) */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setFontMenuOpen((prev) => !prev);
                                setColorMenuOpen(false);
                                setAlignMenuOpen(false);
                            }}
                            title={t("profile.bio.fontTooltip")}
                            className={`h-7 px-2 rounded-lg flex items-center gap-1.5 transition-[background-color,color,border-color] cursor-pointer ${
                                fontMenuOpen
                                    ? "bg-surface-hover text-text"
                                    : "text-text-muted hover:text-text hover:bg-surface-hover"
                            }`}
                        >
                            <FontAwesomeIcon icon={faFont} className="text-[11px]" />
                            <span className="text-[11px] font-bold truncate max-w-[56px]">
                                {activeFontMeta.label}
                            </span>
                            <FontAwesomeIcon weight="bold" icon={faChevronDown} className="text-[8px] opacity-70" />
                        </button>

                        {fontMenuOpen && (
                            <div className={`absolute ${shouldOpenUpwards ? "bottom-full mb-1.5" : "top-full mt-1.5"} left-0 w-36 py-1 rounded-xl bg-surface ring-1 ring-border-subtle shadow-2xl z-50 flex flex-col`}>
                                {BIO_FONTS.map((f) => (
                                    <button
                                        key={f.value}
                                        type="button"
                                        onClick={() => handleSelectFont(f.value)}
                                        className={`px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-surface-hover transition-colors cursor-pointer ${
                                            activeFont === f.value ? "text-primary font-bold" : "text-text"
                                        }`}
                                    >
                                        <span className={f.className}>{f.label}</span>
                                        {activeFont === f.value && (
                                            <span className="text-[10px]">●</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Color Dropdown */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setColorMenuOpen((prev) => !prev);
                                setFontMenuOpen(false);
                                setAlignMenuOpen(false);
                            }}
                            title={t("profile.bio.colorTooltip")}
                            className={`h-7 px-2 rounded-lg flex items-center gap-1.5 transition-[background-color,color,border-color] cursor-pointer ${
                                colorMenuOpen
                                    ? "bg-surface-hover text-text"
                                    : "text-text-muted hover:text-text hover:bg-surface-hover"
                            }`}
                        >
                            <div
                                className={`w-3 h-3 rounded-full ring-1 ring-border-strong shadow-xs ${activeColorMeta.bgClass}`}
                            />
                            <FontAwesomeIcon weight="bold" icon={faChevronDown} className="text-[8px] opacity-70" />
                        </button>

                        {colorMenuOpen && (
                            <div className={`absolute ${shouldOpenUpwards ? "bottom-full mb-1.5" : "top-full mt-1.5"} left-0 w-36 p-1.5 rounded-xl bg-surface ring-1 ring-border-subtle shadow-2xl z-50 flex flex-col gap-1`}>
                                {BIO_COLORS.map((c) => (
                                    <button
                                        key={c.value}
                                        type="button"
                                        onClick={() => handleSelectColor(c.value)}
                                        className={`px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center gap-2 hover:bg-surface-hover transition-colors cursor-pointer ${
                                            activeColor === c.value
                                                ? "bg-primary-soft text-primary font-bold"
                                                : "text-text"
                                        }`}
                                    >
                                        <div
                                            className={`w-3 h-3 rounded-full shrink-0 ring-1 ring-border-strong ${c.bgClass}`}
                                        />
                                        <span className="truncate">{t(c.labelKey)}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="w-px h-4 bg-border-subtle mx-0.5" />

                    {/* Align Dropdown */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setAlignMenuOpen((prev) => !prev);
                                setFontMenuOpen(false);
                                setColorMenuOpen(false);
                            }}
                            title={t("profile.bio.alignTooltip")}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-[background-color,color,border-color] cursor-pointer ${
                                alignMenuOpen
                                    ? "bg-surface-hover text-text"
                                    : "text-text-muted hover:text-text hover:bg-surface-hover"
                            }`}
                        >
                            <FontAwesomeIcon
                                icon={
                                    activeAlign === "center"
                                        ? faAlignCenter
                                        : activeAlign === "right"
                                        ? faAlignRight
                                        : faAlignLeft
                                }
                                className="text-xs"
                            />
                        </button>

                        {alignMenuOpen && (
                            <div className={`absolute ${shouldOpenUpwards ? "bottom-full mb-1.5" : "top-full mt-1.5"} right-0 py-1 px-1 rounded-xl bg-surface ring-1 ring-border-subtle shadow-2xl z-50 flex items-center gap-1`}>
                                {BIO_ALIGNMENTS.map((a) => (
                                    <button
                                        key={a.value}
                                        type="button"
                                        onClick={() => handleSelectAlign(a.value)}
                                        title={t(a.labelKey)}
                                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                            activeAlign === a.value
                                                ? "bg-primary text-white"
                                                : "text-text-muted hover:text-text hover:bg-surface-hover"
                                        }`}
                                    >
                                        <FontAwesomeIcon
                                            icon={
                                                a.value === "center"
                                                    ? faAlignCenter
                                                    : a.value === "right"
                                                    ? faAlignRight
                                                    : faAlignLeft
                                            }
                                            className="text-xs"
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>,
                document.body
            )}

            {/* ── INLINE WYSIWYG CONTENTEDITABLE AREA ── */}
            <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={handleInput}
                onPaste={handlePaste}
                onKeyDown={handleKeyDown}
                data-placeholder={resolvedPlaceholder}
                className="outline-none min-h-[4.5rem] w-full flex flex-col gap-1 text-sm select-text cursor-text leading-relaxed text-text empty:before:content-[attr(data-placeholder)] empty:before:text-text-faint empty:before:pointer-events-none"
            />

            {/* ── SUBTLE BOTTOM META ROW (Presets + Live Character Counter) ── */}
            <div className="mt-3 pt-2.5 border-t border-border-subtle/70 flex items-center justify-between text-[11px] text-text-faint select-none">
                {/* Presets dropdown chip */}
                <div className="relative" ref={presetContainerRef}>
                    <button
                        type="button"
                        onClick={() => setPresetMenuOpen((prev) => !prev)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface hover:bg-surface-hover text-text-muted hover:text-text transition-[background-color,color,border-color] cursor-pointer text-[11px] font-semibold"
                    >
                        <FontAwesomeIcon icon={faWandMagicSparkles} className="text-primary text-[10px]" />
                        <span>{t("profile.bio.presetsBtn")}</span>
                        <FontAwesomeIcon weight="bold" icon={faChevronDown} className="text-[8px] opacity-70" />
                    </button>

                    {presetMenuOpen && (
                        <div className="absolute bottom-full mb-1.5 left-0 w-48 py-1.5 rounded-xl bg-surface ring-1 ring-border-subtle shadow-2xl z-50 flex flex-col">
                            <div className="px-3 py-1 text-[10px] font-semibold text-text-faint border-b border-border-subtle/70">
                                {t("profile.bio.presetsHeading")}
                            </div>
                            {BIO_PRESETS.map((p) => (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => handleApplyPreset(p)}
                                    className="px-3 py-1.5 text-left text-xs hover:bg-surface-hover transition-colors flex items-center gap-2 cursor-pointer group/btn"
                                >
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-inner text-primary shrink-0">{p.badge}</span>
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-text font-semibold leading-tight truncate">
                                            {p.name}
                                        </span>
                                        <span className="text-[10px] text-text-faint truncate">
                                            {p.descriptionKey ? t(p.descriptionKey) : p.description}
                                        </span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Character Counter */}
                <div className="flex items-center gap-1.5 tabular-nums">
                    <span
                        className={`font-mono font-medium transition-colors ${
                            isOverLimit
                                ? "text-accent-400 font-bold"
                                : charCount > 250
                                ? "text-gold-400 font-bold"
                                : "text-text-faint"
                        }`}
                    >
                        {charCount} / {MAX_BIO_CHAR_LIMIT}
                    </span>
                    {isOverLimit && (
                        <span className="text-accent-400 text-[10px] font-bold">
                            {t("profile.bio.overLimit")}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};
