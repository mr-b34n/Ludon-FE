import React, { useState, useRef } from "react";
import { X } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";

export interface TagsInputProps {
    tags: string[];
    onChange: (tags: string[]) => void;
    maxTags?: number;
    placeholder?: string;
    addMorePlaceholder?: string;
    className?: string;
    disabled?: boolean;
}

/**
 * Shared interactive hashtag/chip input supporting Enter/comma/space, paste splitting, and Backspace delete.
 */
export const TagsInput: React.FC<TagsInputProps> = ({
    tags,
    onChange,
    maxTags = 10,
    placeholder,
    addMorePlaceholder,
    className,
    disabled = false,
}) => {
    const { t } = useTranslation();
    const [inputValue, setInputValue] = useState("");
    const inputRef = useRef<HTMLInputElement>(null);

    const addTag = (raw: string) => {
        const cleaned = raw
            .trim()
            .replace(/^#+/, "")
            .replace(/[, ]+/g, "")
            .toLowerCase();
        if (!cleaned) {
            setInputValue("");
            return;
        }
        if (tags.length >= maxTags && !tags.includes(cleaned)) {
            return;
        }
        if (!tags.includes(cleaned)) {
            onChange([...tags, cleaned]);
        }
        setInputValue("");
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter" || e.key === "," || e.key === " ") {
            e.preventDefault();
            addTag(inputValue);
        } else if (e.key === "Backspace" && !inputValue && tags.length > 0) {
            e.preventDefault();
            onChange(tags.slice(0, -1));
        }
    };

    const handleBlur = () => {
        if (inputValue.trim()) {
            addTag(inputValue);
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const text = e.clipboardData.getData("text");
        if (text && (text.includes(",") || text.includes(" ") || text.includes("#"))) {
            e.preventDefault();
            const items = text
                .split(/[, \s]+/)
                .map((s) => s.trim().replace(/^#+/, "").toLowerCase())
                .filter(Boolean);
            const merged = Array.from(new Set([...tags, ...items])).slice(0, maxTags);
            onChange(merged);
            setInputValue("");
        }
    };

    const removeTag = (tagToRemove: string) => {
        onChange(tags.filter((tag) => tag !== tagToRemove));
    };

    return (
        <div
            onClick={() => !disabled && inputRef.current?.focus()}
            className={cn("flex flex-wrap items-center gap-1.5 py-0.5 cursor-text", className)}
        >
            {tags.map((tag) => (
                <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium text-text-muted hover:text-text bg-surface-hover/80 hover:bg-surface-hover border border-border/50 transition-colors group select-none animate-fade-in"
                >
                    <span className="text-primary/70 font-semibold">#</span>
                    <span>{tag}</span>
                    {!disabled && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                removeTag(tag);
                            }}
                            className="text-text-faint group-hover:text-text-muted hover:text-rose-400 p-0.5 rounded cursor-pointer transition-colors"
                            title={t("feed.removeTag")}
                            aria-label={t("feed.removeTag")}
                        >
                            <X size={10} weight="bold" />
                        </button>
                    )}
                </span>
            ))}
            <input
                ref={inputRef}
                type="text"
                value={inputValue}
                disabled={disabled}
                spellCheck={false}
                autoCorrect="off"
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={handleBlur}
                onPaste={handlePaste}
                placeholder={
                    tags.length === 0
                        ? (placeholder ?? t("feed.tagsPlaceholder"))
                        : tags.length >= maxTags
                          ? `${maxTags}/${maxTags}`
                          : (addMorePlaceholder ?? t("feed.addMoreTags"))
                }
                className="bg-transparent border-none outline-none text-xs text-text placeholder:text-text-faint/70 min-w-[90px] flex-1 py-0.5 focus:ring-0 disabled:opacity-50"
            />
            {tags.length >= Math.max(1, maxTags - 2) && (
                <span
                    className={`text-[10px] font-mono shrink-0 ${
                        tags.length >= maxTags ? "text-amber-400" : "text-text-faint"
                    }`}
                >
                    {tags.length}/{maxTags}
                </span>
            )}
        </div>
    );
};
