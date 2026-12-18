import type { ComponentType, CSSProperties } from "react";
import type { IconWeight } from "@phosphor-icons/react";

export type AppIconComponent = ComponentType<{
    size?: string | number;
    className?: string;
    weight?: IconWeight;
    style?: CSSProperties;
    "aria-hidden"?: boolean;
}> & { displayName?: string };

/**
 * Phosphor icons whose `fill` weight adds an inner solid shape (e.g. MagnifyingGlass)
 * or wraps the glyph in a solid square/circle box (e.g. X, Plus, Check, Arrows, Text*).
 * When rendered via `AppIcon` without an explicit `weight`, these default to `"bold"`.
 * Matched by `displayName` to preserve 100% tree-shaking.
 */
const STROKE_DEFAULT_ICON_NAMES = new Set<string>([
    "MagnifyingGlassIcon",
    "MagnifyingGlassMinusIcon",
    "MagnifyingGlassPlusIcon",
    "XIcon",
    "PlusIcon",
    "MinusIcon",
    "CheckIcon",
    "ChecksIcon",
    "ArrowBendUpLeftIcon",
    "ArrowClockwiseIcon",
    "ArrowCounterClockwiseIcon",
    "ArrowDownIcon",
    "ArrowElbowDownRightIcon",
    "ArrowLeftIcon",
    "ArrowRightIcon",
    "ArrowSquareOutIcon",
    "ArrowUpIcon",
    "ArrowsOutIcon",
    "CircleNotchIcon",
    "ClockCounterClockwiseIcon",
    "AtIcon",
    "HashIcon",
    "CodeIcon",
    "QuotesIcon",
    "CropIcon",
    "CrosshairIcon",
    "DotsThreeIcon",
    "DotsThreeVerticalIcon",
    "DownloadSimpleIcon",
    "LinkIcon",
    "LinuxLogoIcon",
    "PaperclipIcon",
    "ShuffleIcon",
    "SignInIcon",
    "SignOutIcon",
    "SlidersHorizontalIcon",
    "ListIcon",
    "ListBulletsIcon",
    "ListNumbersIcon",
    "TextAlignCenterIcon",
    "TextAlignLeftIcon",
    "TextAlignRightIcon",
    "TextBIcon",
    "TextItalicIcon",
    "TextStrikethroughIcon",
    "TextTIcon",
    "EraserIcon",
]);

export function resolveDefaultIconWeight(Icon: AppIconComponent): IconWeight {
    return Icon.displayName && STROKE_DEFAULT_ICON_NAMES.has(Icon.displayName)
        ? "bold"
        : "fill";
}
