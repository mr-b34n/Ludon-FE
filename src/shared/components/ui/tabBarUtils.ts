import type React from "react";

export interface TabBarItem<T extends string = string> {
    id: T;
    label: string;
    icon?: React.ReactNode;
    badge?: number | string;
    badgeDot?: boolean;
    hideLabel?: boolean;
    title?: string;
    disabled?: boolean;
    tabId?: string;
    ariaControls?: string;
}

/**
 * Computes the next enabled tab index for standard WAI-ARIA horizontal tablist keys.
 */
export function getNextTabIndex<T extends string>(
    key: string,
    currentIndex: number,
    items: readonly TabBarItem<T>[]
): number | null {
    const enabledIndices = items
        .map((item, idx) => (item.disabled ? -1 : idx))
        .filter((idx) => idx !== -1);

    if (enabledIndices.length === 0) return null;

    const currentPos = enabledIndices.indexOf(currentIndex);
    if (key === "ArrowRight") {
        const nextPos = currentPos === -1 ? 0 : (currentPos + 1) % enabledIndices.length;
        return enabledIndices[nextPos];
    }
    if (key === "ArrowLeft") {
        const prevPos =
            currentPos === -1
                ? enabledIndices.length - 1
                : (currentPos - 1 + enabledIndices.length) % enabledIndices.length;
        return enabledIndices[prevPos];
    }
    if (key === "Home") {
        return enabledIndices[0];
    }
    if (key === "End") {
        return enabledIndices[enabledIndices.length - 1];
    }
    return null;
}
