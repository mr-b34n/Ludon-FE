import { useCallback, useEffect, useRef, useState } from "react";

interface ScrollLock {
    targetId: string;
    settleTimer: number | null;
    maxTimer: number | null;
}

interface StageDef {
    id: string;
    label: string;
    charmId: "void-heart" | "wayward-compass" | "soul-catcher" | "kingsoul" | "mark-of-pride";
    charmName: string;
}

const STAGES: readonly StageDef[] = [
    { id: "game-stage-hero", label: "Sanctuary", charmId: "void-heart", charmName: "Void Heart" },
    { id: "game-about-details", label: "About", charmId: "wayward-compass", charmName: "Wayward Compass" },
    { id: "game-stage-gallery", label: "Gallery", charmId: "soul-catcher", charmName: "Soul Catcher" },
    { id: "game-stage-requirements", label: "System Specs", charmId: "kingsoul", charmName: "Kingsoul" },
    { id: "game-stage-related", label: "Related Games", charmId: "mark-of-pride", charmName: "Mark of Pride" },
];

const INITIAL_SSR_STAGE_IDS: readonly string[] = [
    "game-stage-hero",
    "game-about-details",
    "game-stage-gallery",
    "game-stage-related",
];

const CharmStageIcon = ({ id }: { id: StageDef["charmId"] }) => {
    switch (id) {
        case "wayward-compass":
            return (
                <svg viewBox="0 0 28 28" fill="none" className="w-6 h-6" aria-hidden="true">
                    <path d="M14 3.5L16.8 11.2L24.5 14L16.8 16.8L14 24.5L11.2 16.8L3.5 14L11.2 11.2L14 3.5Z" fill="currentColor" opacity="0.95" />
                    <path d="M14 7.5L15.4 12.6L20.5 14L15.4 15.4L14 20.5L12.6 15.4L7.5 14L12.6 12.6L14 7.5Z" className="fill-surface" opacity="0.35" />
                    <circle cx="14" cy="14" r="2.1" className="fill-surface" />
                </svg>
            );
        case "soul-catcher":
            return (
                <svg viewBox="0 0 28 28" fill="none" className="w-6 h-6" aria-hidden="true">
                    <path
                        d="M7.5 11.2C7.5 7.4 10.4 4.8 14 4.8C17.6 4.8 20.5 7.4 20.5 11.2C20.5 15.8 17.4 19.6 14 23.2C10.6 19.6 7.5 15.8 7.5 11.2Z"
                        stroke="currentColor"
                        strokeWidth="1.45"
                        fill="currentColor"
                        fillOpacity="0.22"
                    />
                    <path d="M10.2 21.8H17.8M14 10.2V16.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    <circle cx="14" cy="11.2" r="2.1" fill="currentColor" />
                </svg>
            );
        case "kingsoul":
            return (
                <svg viewBox="0 0 28 28" fill="none" className="w-6 h-6" aria-hidden="true">
                    <path
                        d="M14 3.8L17.2 8.2L22.6 6.8L21.2 12.2L25 15.6L19.6 17.2L19.2 22.8L14 20.2L8.8 22.8L8.4 17.2L3 15.6L6.8 12.2L5.4 6.8L10.8 8.2L14 3.8Z"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        fill="currentColor"
                        fillOpacity="0.24"
                        strokeLinejoin="round"
                    />
                    <circle cx="14" cy="13.8" r="2.2" fill="currentColor" />
                </svg>
            );
        case "mark-of-pride":
            return (
                <svg viewBox="0 0 28 28" fill="none" className="w-6 h-6" aria-hidden="true">
                    <path d="M7.2 6.8L20.8 21.2M20.8 6.8L7.2 21.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                    <path d="M14 3.5L17.4 14L14 24.5L10.6 14L14 3.5Z" fill="currentColor" opacity="0.92" />
                    <circle cx="14" cy="14" r="1.6" className="fill-surface" />
                </svg>
            );
        case "void-heart":
        default:
            return (
                <svg viewBox="0 0 28 28" fill="none" className="w-6 h-6" aria-hidden="true">
                    <path
                        d="M8.8 4.2C7.2 6.8 7.2 9.6 8.2 11.2C7.2 12.8 6.8 14.6 6.8 16.4C6.8 20.6 10.0 23.6 14 23.6C18.0 23.6 21.2 20.6 21.2 16.4C21.2 14.6 20.8 12.8 19.8 11.2C20.8 9.6 20.8 6.8 19.2 4.2C17.9 6.2 17.3 8.4 17.2 10.2C16.2 9.7 15.1 9.5 14 9.5C12.9 9.5 11.8 9.7 10.8 10.2C10.7 8.4 10.1 6.2 8.8 4.2Z"
                        fill="currentColor"
                        fillOpacity="0.92"
                    />
                    <ellipse cx="11.3" cy="16.4" rx="1.45" ry="2.2" transform="rotate(-12 11.3 16.4)" className="fill-surface" />
                    <ellipse cx="16.7" cy="16.4" rx="1.45" ry="2.2" transform="rotate(12 16.7 16.4)" className="fill-surface" />
                </svg>
            );
    }
};

const findScrollContainer = (): HTMLElement | null => {
    const root = document.querySelector('[data-game-extension="hollow-knight"]');
    let el = root?.parentElement ?? null;
    while (el) {
        const st = getComputedStyle(el);
        if (st.overflowY === "auto" || st.overflowY === "scroll") {
            return el;
        }
        el = el.parentElement;
    }
    return null;
};

export const HallownestStageRail = () => {
    const [visibleIds, setVisibleIds] = useState<string[]>(() => [...INITIAL_SSR_STAGE_IDS]);
    const [activeStageId, setActiveStageId] = useState<string>("game-stage-hero");
    const scrollLockRef = useRef<ScrollLock | null>(null);

    const clearScrollLock = useCallback(() => {
        const lock = scrollLockRef.current;
        if (!lock) return;
        if (lock.settleTimer !== null) {
            window.clearTimeout(lock.settleTimer);
        }
        if (lock.maxTimer !== null) {
            window.clearTimeout(lock.maxTimer);
        }
        scrollLockRef.current = null;
    }, []);

    const computeActiveStage = useCallback((ids: readonly string[]) => {
        if (scrollLockRef.current !== null || ids.length === 0) return;
        const scroller = findScrollContainer();
        const scrollTop = scroller ? scroller.scrollTop : window.scrollY;
        const clientHeight = scroller ? scroller.clientHeight : window.innerHeight;
        const scrollHeight = scroller ? scroller.scrollHeight : document.documentElement.scrollHeight;
        const scrollerTop = scroller ? scroller.getBoundingClientRect().top : 0;

        if (scrollTop < 120) {
            setActiveStageId(ids[0]);
            return;
        }
        if (scrollTop + clientHeight >= scrollHeight - 40) {
            setActiveStageId(ids[ids.length - 1]);
            return;
        }

        let currentId = ids[0];
        for (const id of ids) {
            const el = document.getElementById(id);
            if (!el) continue;
            if (el.getBoundingClientRect().top - scrollerTop <= 220) {
                currentId = id;
            }
        }
        setActiveStageId(currentId);
    }, []);

    useEffect(() => {
        const root = document.querySelector('[data-game-extension="hollow-knight"]');
        if (!root) return;

        let latestIds: string[] = [];

        const syncVisibleStages = () => {
            const nextIds = STAGES.filter((s) => root.querySelector(`#${s.id}`)).map((s) => s.id);
            const changed =
                nextIds.length !== latestIds.length ||
                nextIds.some((id, idx) => id !== latestIds[idx]);
            if (changed) {
                latestIds = nextIds;
                setVisibleIds(nextIds);
                computeActiveStage(nextIds);
            }
        };

        syncVisibleStages();

        const observer = new MutationObserver(syncVisibleStages);
        observer.observe(root, { childList: true, subtree: true });

        const scroller = findScrollContainer();
        const scrollTarget: HTMLElement | Window = scroller ?? window;
        let rafId: number | null = null;

        const handleScrollOrResize = () => {
            const lock = scrollLockRef.current;
            if (lock !== null) {
                if (lock.settleTimer !== null) {
                    window.clearTimeout(lock.settleTimer);
                }
                lock.settleTimer = window.setTimeout(clearScrollLock, 140);
                return;
            }
            if (rafId !== null) return;
            rafId = window.requestAnimationFrame(() => {
                rafId = null;
                computeActiveStage(latestIds);
            });
        };

        const handleScrollEnd = () => {
            if (scrollLockRef.current !== null) {
                clearScrollLock();
            }
        };

        const handleUserInterrupt = () => {
            if (scrollLockRef.current !== null) {
                clearScrollLock();
            }
        };

        scrollTarget.addEventListener("scroll", handleScrollOrResize, { passive: true });
        scrollTarget.addEventListener("scrollend", handleScrollEnd, { passive: true });
        scrollTarget.addEventListener("wheel", handleUserInterrupt, { passive: true });
        scrollTarget.addEventListener("touchstart", handleUserInterrupt, { passive: true });
        window.addEventListener("resize", handleScrollOrResize, { passive: true });

        return () => {
            observer.disconnect();
            scrollTarget.removeEventListener("scroll", handleScrollOrResize);
            scrollTarget.removeEventListener("scrollend", handleScrollEnd);
            scrollTarget.removeEventListener("wheel", handleUserInterrupt);
            scrollTarget.removeEventListener("touchstart", handleUserInterrupt);
            window.removeEventListener("resize", handleScrollOrResize);
            if (rafId !== null) {
                window.cancelAnimationFrame(rafId);
            }
            clearScrollLock();
        };
    }, [clearScrollLock, computeActiveStage]);

    const visibleStages = STAGES.filter((stage) => visibleIds.includes(stage.id));
    if (visibleStages.length < 2) {
        return null;
    }

    const handleStageClick = (stageId: string) => {
        clearScrollLock();
        setActiveStageId(stageId);

        const scroller = findScrollContainer();
        const prefersReduced =
            typeof window !== "undefined" &&
            window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const behavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";

        const currentScrollTop = scroller ? scroller.scrollTop : window.scrollY;
        const clientHeight = scroller ? scroller.clientHeight : window.innerHeight;
        const scrollHeight = scroller ? scroller.scrollHeight : document.documentElement.scrollHeight;
        const maxScroll = Math.max(0, scrollHeight - clientHeight);

        let desiredTop = 0;
        if (stageId !== "game-stage-hero") {
            const target = document.getElementById(stageId);
            if (!target) return;
            desiredTop = scroller
                ? scroller.scrollTop +
                  (target.getBoundingClientRect().top - scroller.getBoundingClientRect().top) -
                  80
                : target.getBoundingClientRect().top + window.scrollY - 80;
            desiredTop = Math.max(0, desiredTop);
        }

        const clampedTop = Math.min(desiredTop, maxScroll);

        if (Math.abs(currentScrollTop - clampedTop) > 1) {
            scrollLockRef.current = {
                targetId: stageId,
                settleTimer: window.setTimeout(clearScrollLock, 180),
                maxTimer: window.setTimeout(clearScrollLock, 1200),
            };
        }

        if (scroller) {
            scroller.scrollTo({ top: clampedTop, behavior });
        } else {
            window.scrollTo({ top: clampedTop, behavior });
        }
    };

    return (
        <nav
            data-game-slot="hollow-knight-stage-rail"
            data-hk-stage-rail="true"
            aria-label="Hollow Knight page stages"
            className="fixed right-3 2xl:right-6 top-1/2 -translate-y-1/2 z-30 hidden xl:flex flex-col items-center"
        >
            <div className="relative px-1 py-2.5 flex flex-col items-center gap-2.5">
                {/* Vertical pale-silk spine */}
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-4 left-1/2 -translate-x-1/2 w-px bg-gradient-to-b from-transparent via-border/55 to-transparent"
                />
                {/* Top & bottom micro diamond caps */}
                <span
                    aria-hidden="true"
                    className="pointer-events-none relative w-1 h-1 rotate-45 opacity-60 shrink-0"
                    style={{ backgroundColor: "var(--hk-gold)" }}
                />

                {visibleStages.map((stage) => {
                    const isActive = activeStageId === stage.id;
                    return (
                        <button
                            key={stage.id}
                            type="button"
                            data-hk-stage-btn={stage.id}
                            aria-current={isActive ? "location" : undefined}
                            aria-label={`${stage.label} — ${stage.charmName}`}
                            onClick={() => handleStageClick(stage.id)}
                            className={`relative group w-8 h-8 rounded-md bg-transparent flex items-center justify-center transition-[opacity,transform,color,background-color] duration-200 cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
                                isActive
                                    ? "text-primary scale-105"
                                    : "text-text-muted/75 hover:text-primary"
                            }`}
                        >
                            <CharmStageIcon id={stage.charmId} />

                            {isActive && (
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute -right-1 w-1.5 h-1.5 rotate-45 bg-primary"
                                />
                            )}

                            {isActive ? (
                                <span
                                    aria-hidden="true"
                                    className="hk-stage-tooltip pointer-events-none absolute right-full mr-2.5 top-1/2 -translate-y-1/2 px-2 py-1 rounded-sm backdrop-blur-md whitespace-nowrap flex flex-col items-end gap-0.5 transition-[opacity,transform,color,background-color] duration-200"
                                >
                                    <span className="hk-font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-text leading-none">
                                        {stage.label}
                                    </span>
                                    <span className="text-[10px] font-normal text-text-muted leading-none hidden group-hover:block group-focus-visible:block">
                                        {stage.charmName}
                                    </span>
                                </span>
                            ) : (
                                <span
                                    aria-hidden="true"
                                    className="hk-stage-tooltip pointer-events-none absolute right-full mr-3 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-sm backdrop-blur-md whitespace-nowrap flex flex-col items-end gap-0.5 opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 transition-[opacity,transform,color,background-color] duration-200"
                                >
                                    <span className="hk-font-display text-[10px] font-semibold uppercase tracking-[0.16em] text-text leading-none">
                                        {stage.label}
                                    </span>
                                    <span className="text-[10px] font-normal text-text-muted leading-none">
                                        {stage.charmName}
                                    </span>
                                </span>
                            )}
                        </button>
                    );
                })}

                <span
                    aria-hidden="true"
                    className="pointer-events-none relative w-1 h-1 rotate-45 opacity-60 shrink-0"
                    style={{ backgroundColor: "var(--hk-gold)" }}
                />
            </div>
        </nav>
    );
};
