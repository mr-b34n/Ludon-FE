import { useEffect, type RefObject } from "react";

/**
 * Calls `onOutside` when a click happens outside of `ref` (or any ref in an array)
 * or when Escape is pressed. Replaces ad-hoc document mousedown/keydown listeners.
 */
export function useClickOutside<T extends HTMLElement>(
    ref: RefObject<T | null> | readonly RefObject<HTMLElement | null>[],
    onOutside: () => void,
    active = true,
    options?: { listenEscape?: boolean }
) {
    const listenEscape = options?.listenEscape ?? true;

    useEffect(() => {
        if (!active) return;

        const refs = Array.isArray(ref) ? ref : [ref];

        const handleClick = (e: MouseEvent) => {
            const target = e.target as Node;
            const isInside = refs.some((r) => r.current && r.current.contains(target));
            if (!isInside) {
                onOutside();
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (listenEscape && e.key === "Escape") {
                onOutside();
            }
        };

        document.addEventListener("mousedown", handleClick);
        if (listenEscape) {
            document.addEventListener("keydown", handleKeyDown);
        }
        return () => {
            document.removeEventListener("mousedown", handleClick);
            if (listenEscape) {
                document.removeEventListener("keydown", handleKeyDown);
            }
        };
    }, [ref, onOutside, active, listenEscape]);
}
