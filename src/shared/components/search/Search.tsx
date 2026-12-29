import { useState, useRef, useEffect, useMemo } from "react";
import { useLocation, useNavigate, useSearch } from "@tanstack/react-router";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { MagnifyingGlass as faMagnifyingGlass, X as faXmark, Users as faUsers, FileText as faFileLines, ArrowRight as faArrowRight, ClockCounterClockwise as faHistory, Trash as faTrash, User as faUser, GameController as faGamepad } from "@phosphor-icons/react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { useDebounce } from "@/shared/hooks/useDebounce";
import { useRegisterOverlay } from "@/shared/utils/overlayManager";
import { usePostsStore } from "@/features/post";
import { useCommunitiesStore } from "@/features/community";
import { performSearch } from "@/features/search";
import { fetchSearchResults } from "@/features/search/api/searchApi";
import { formatCompactNumber } from "@/features/community/constants";
import { type SearchResults } from "@/features/search/types";
import { Spinner, UserAvatar } from "@/shared/components/ui";
import { DEFAULT_GAME_LOGO } from "@/shared/constants/images";

const RECENT_SEARCHES_KEY = "gamerhub_recent_searches";
const MAX_QUERY_LENGTH = 100;

export interface SearchProps {
    autoFocus?: boolean;
    onCloseMobile?: () => void;
}

export const Search = ({ autoFocus = false, onCloseMobile }: SearchProps = {}) => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const searchParams = useSearch({ strict: false }) as { q?: string };
    const urlQuery = pathname === "/search" && typeof searchParams.q === "string" ? searchParams.q : "";

    const [focused, setFocused] = useState(autoFocus);
    const [value, setValue] = useState(urlQuery);
    const routeSyncKey = pathname === "/search" ? urlQuery : null;
    const [prevRouteSyncKey, setPrevRouteSyncKey] = useState<string | null>(routeSyncKey);
    if (routeSyncKey !== prevRouteSyncKey) {
        setPrevRouteSyncKey(routeSyncKey);
        if (routeSyncKey !== null) {
            setValue(routeSyncKey);
        }
    }

    const [recentSearches, setRecentSearches] = useState<string[]>(() => {
        try {
            const saved = localStorage.getItem(RECENT_SEARCHES_KEY);
            if (saved) {
                const parsed: unknown = JSON.parse(saved);
                if (Array.isArray(parsed)) {
                    return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
                }
            }
        } catch {
            // ignore
        }
        return [];
    });
    const inputRef = useRef<HTMLInputElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (autoFocus && inputRef.current) {
            inputRef.current.focus();
        }
    }, [autoFocus]);

    useRegisterOverlay({
        id: "global-search-dropdown",
        isOpen: focused,
        onClose: () => {
            setFocused(false);
            inputRef.current?.blur();
            onCloseMobile?.();
        },
        priority: 70,
    });

    // Data stores (atomic selectors)
    const posts = usePostsStore((state) => state.posts);
    const communities = useCommunitiesStore((state) => state.communities);
    const contextRef = useRef({ posts, communities });
    const blurTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        contextRef.current = { posts, communities };
    }, [posts, communities]);

    useEffect(() => {
        return () => {
            if (blurTimeoutRef.current !== null) {
                window.clearTimeout(blurTimeoutRef.current);
            }
        };
    }, []);

    const saveRecentSearch = (query: string) => {
        const clean = query.trim();
        if (!clean) return;
        const updated = [clean, ...recentSearches.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
        setRecentSearches(updated);
        try {
            localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
        } catch {
            // ignore
        }
    };

    const clearRecentSearches = () => {
        setRecentSearches([]);
        try {
            localStorage.removeItem(RECENT_SEARCHES_KEY);
        } catch {
            // ignore
        }
    };

    const removeRecentSearch = (term: string) => {
        const updated = recentSearches.filter((s) => s !== term);
        setRecentSearches(updated);
        try {
            localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
        } catch {
            // ignore
        }
    };

    const debouncedValue = useDebounce(value, 500);

    // Immediate client search fallback
    const clientResults = useMemo(() => {
        return performSearch(debouncedValue, posts, communities);
    }, [debouncedValue, posts, communities]);

    // Live API search results
    const [liveResults, setLiveResults] = useState<SearchResults | null>(null);
    const [isSearching, setIsSearching] = useState(false);

    useEffect(() => {
        if (!focused) return;
        const clean = debouncedValue.trim();
        if (clean.length < 2) {
            void Promise.resolve().then(() => {
                setLiveResults(null);
                setIsSearching(false);
            });
            return;
        }

        let isMounted = true;
        void Promise.resolve()
            .then(() => {
                if (!isMounted) return null;
                setIsSearching(true);
                return fetchSearchResults(clean, "all", 1, 5, contextRef.current);
            })
            .then((res) => {
                if (isMounted && res) {
                    setIsSearching(false);
                    if (res.success) {
                        setLiveResults({
                            games: res.data.games,
                            communities: res.data.communities,
                            posts: res.data.posts,
                            users: res.data.users,
                            squads: [],
                            totalCount: res.pagination.total || (res.data.games.length + res.data.communities.length + res.data.posts.length + res.data.users.length),
                        });
                    }
                }
            })
            .catch(() => {
                if (isMounted) setIsSearching(false);
            });

        return () => {
            isMounted = false;
        };
    }, [focused, debouncedValue]);

    const searchResults = liveResults || clientResults;
    const trimmedValue = value.trim();
    const isDebouncePending = trimmedValue.length >= 2 && trimmedValue !== debouncedValue.trim();

    const handleExecuteSearch = (queryToSearch?: string) => {
        const query = (queryToSearch !== undefined ? queryToSearch : value).trim().slice(0, MAX_QUERY_LENGTH);
        if (!query) return;

        saveRecentSearch(query);
        setFocused(false);
        inputRef.current?.blur();
        onCloseMobile?.();

        navigate({
            to: "/search",
            search: { q: query, tab: "all", type: "all", page: 1, size: 10 },
        });
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleExecuteSearch();
        }
    };

    return (
        <div ref={containerRef} className="relative w-full h-full flex items-center">
            {/* Search Input Bar */}
            <div
                className={`
                flex flex-row items-center gap-2.5 px-3.5 h-[38px]
                w-full bg-surface-hover hover:bg-surface-active border border-border/40
                rounded-xl text-xs sm:text-sm
                transition-colors duration-150 cursor-text
                focus-within:ring-2 focus-within:ring-primary/40
                ${
                    focused
                        ? "bg-surface-inner text-text border-primary/70 shadow-xs"
                        : "text-text-muted"
                }
            `}
                onClick={() => inputRef.current?.focus()}
            >
                <FontAwesomeIcon
                    icon={faMagnifyingGlass}
                    className={`text-xs shrink-0 transition-colors duration-150 ${
                        focused ? "text-primary" : "text-text-faint"
                    }`}
                />

                <input
                    id="global-search-input"
                    ref={inputRef}
                    type="text"
                    autoComplete="off"
                    aria-label={t("common.search", { defaultValue: "Search" })}
                    maxLength={MAX_QUERY_LENGTH}
                    value={value}
                    onChange={(e) => {
                        const nextVal = e.target.value;
                        setValue(nextVal);
                        if (nextVal.trim().length < 2) {
                            setLiveResults(null);
                            setIsSearching(false);
                        }
                    }}
                    onFocus={() => {
                        if (blurTimeoutRef.current !== null) {
                            window.clearTimeout(blurTimeoutRef.current);
                            blurTimeoutRef.current = null;
                        }
                        setFocused(true);
                    }}
                    onBlur={() => {
                        // Delay blur to allow clicks on dropdown items
                        blurTimeoutRef.current = window.setTimeout(() => setFocused(false), 200);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder={t("search.placeholder", { defaultValue: "Search games, posts, people…" })}
                    className="w-full focus:outline-none bg-transparent text-xs sm:text-sm text-text placeholder:text-text-faint"
                />

                {!focused && !value && (
                    <div className="hidden sm:flex shrink-0 items-center">
                        <kbd className="flex items-center justify-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold text-text-muted bg-surface border border-border-strong/80 shadow-[0_1px_0_rgba(15,23,42,0.08)] dark:border-border/40 dark:shadow-none">
                            /
                        </kbd>
                    </div>
                )}

                {value && (
                    <button
                        type="button"
                        aria-label={t("common.close", { defaultValue: "Clear search" })}
                        onClick={(e) => {
                            e.stopPropagation();
                            setValue("");
                            setLiveResults(null);
                            setIsSearching(false);
                            inputRef.current?.focus();
                        }}
                        className="shrink-0 w-4 h-4 flex items-center justify-center rounded-full text-text-faint hover:text-text transition-colors text-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        <FontAwesomeIcon icon={faXmark} />
                    </button>
                )}
            </div>

            {/* Dropdown Popover */}
            {focused && (
                <div
                    onMouseDown={(e) => e.preventDefault()}
                    className="
                        fixed sm:absolute top-[63px] sm:top-full mt-1.5 sm:mt-2 left-2 right-2 sm:left-0 sm:right-auto sm:w-full z-50
                        pointer-events-auto
                    "
                >
                    {/* Dropdown Body Box */}
                    <div className="w-full bg-surface border border-border rounded-2xl shadow-2xl max-h-[75vh] overflow-y-auto animate-dropdown">
                        {/* Scenario A: Live search results when typing */}
                        {trimmedValue ? (
                            <div className="flex flex-col py-2">
                                {trimmedValue.length < 2 ? (
                                    <div className="p-6 text-center text-xs text-text-faint">
                                        {t("search.queryTooShort")}
                                    </div>
                                ) : isSearching || isDebouncePending ? (
                                    <div className="flex items-center justify-center p-6 text-primary gap-2 font-bold text-xs">
                                        <Spinner size={14} className="text-primary" />
                                        <span>{t("search.searching", { defaultValue: "Đang tìm kiếm..." })}</span>
                                    </div>
                                ) : searchResults.totalCount === 0 ? (
                                    <div className="p-6 text-center text-xs text-text-faint">
                                        {t("search.noResultsFor", { value: trimmedValue, defaultValue: `Không tìm thấy kết quả phù hợp cho "${trimmedValue}"` })}
                                    </div>
                                ) : (
                                    <>
                                        {/* Games preview */}
                                        {(searchResults.games || []).length > 0 && (
                                            <div className="flex flex-col border-b border-border/40 pb-2 mb-2">
                                                <p className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-faint flex items-center gap-1.5">
                                                    <FontAwesomeIcon icon={faGamepad} className="text-primary" />
                                                    <span>{t("search.gamesTitle")} ({(searchResults.games || []).length})</span>
                                                </p>
                                                {searchResults.games.slice(0, 3).map((game) => (
                                                    <button
                                                        key={game.id}
                                                        type="button"
                                                        onClick={() => {
                                                            saveRecentSearch(game.name);
                                                            setFocused(false);
                                                            onCloseMobile?.();
                                                            navigate({ to: "/game/$gameSlug", params: { gameSlug: game.slug } });
                                                        }}
                                                        className="flex items-center gap-3 px-4 py-2 hover:bg-surface-hover text-left transition-colors cursor-pointer"
                                                    >
                                                        <img
                                                            src={game.headerImage || game.bannerUrl || game.capsuleImage || game.logoUrl || DEFAULT_GAME_LOGO}
                                                            alt={game.name}
                                                            width={40}
                                                            height={24}
                                                            loading="lazy"
                                                            decoding="async"
                                                            referrerPolicy="no-referrer"
                                                            onError={(e) => {
                                                                e.currentTarget.onerror = null;
                                                                e.currentTarget.src = DEFAULT_GAME_LOGO;
                                                            }}
                                                            className="w-10 h-6 rounded-md object-cover shrink-0 bg-surface-inner"
                                                        />
                                                        <div className="flex flex-col min-w-0">
                                                            <span className="text-xs font-bold text-text truncate">
                                                                {game.name}
                                                            </span>
                                                            {(game.genres?.length || game.developer) && (
                                                                <span className="text-[10px] text-text-muted truncate">
                                                                    {game.genres?.slice(0, 2).join(", ") || game.developer}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {/* Communities preview */}
                                        {(searchResults.communities || []).length > 0 && (
                                            <div className="flex flex-col border-b border-border/40 pb-2 mb-2">
                                                <p className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-faint flex items-center gap-1.5">
                                                    <FontAwesomeIcon icon={faUsers} className="text-primary" />
                                                    <span>{t("search.communitiesTitle", { defaultValue: "Cộng đồng" })} ({(searchResults.communities || []).length})</span>
                                                </p>
                                                {searchResults.communities.slice(0, 3).map((comm) => (
                                                    <button
                                                        key={comm.id}
                                                        type="button"
                                                        onClick={() => {
                                                            saveRecentSearch(comm.name);
                                                            setFocused(false);
                                                            onCloseMobile?.();
                                                            navigate({ to: "/community/$communityId", params: { communityId: String(comm.id) } });
                                                        }}
                                                        className="flex items-center gap-3 px-4 py-2 hover:bg-surface-hover text-left transition-colors cursor-pointer"
                                                    >
                                                        <img
                                                            src={comm.logo}
                                                            alt={comm.name}
                                                            width={32}
                                                            height={32}
                                                            loading="lazy"
                                                            decoding="async"
                                                            referrerPolicy="no-referrer"
                                                            className="w-8 h-8 rounded-xl object-cover shrink-0"
                                                        />
                                                        <div className="flex flex-col min-w-0">
                                                            <span className="text-xs font-bold text-text truncate">
                                                                {comm.name}
                                                            </span>
                                                            <span className="text-[10px] text-text-muted">
                                                                {t((comm.membersCount ?? comm.members ?? 0) === 1 ? "search.memberSingular" : "search.members", { count: formatCompactNumber(comm.membersCount ?? comm.members ?? 0) })} • {comm.category}
                                                            </span>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        {/* Users preview */}
                                        {(searchResults.users || []).length > 0 && (
                                            <div className="flex flex-col border-b border-border/40 pb-2 mb-2">
                                                <p className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-faint flex items-center gap-1.5">
                                                    <FontAwesomeIcon icon={faUser} className="text-primary" />
                                                    <span>{t("search.usersTitle", { defaultValue: "Người dùng" })} ({(searchResults.users || []).length})</span>
                                                </p>
                                                {searchResults.users.slice(0, 3).map((u) => {
                                                    const profileParam = u.username ? u.username.replace(/^@/, '') : (u.id || "me");
                                                    return (
                                                        <button
                                                            key={u.id}
                                                            type="button"
                                                            onClick={() => {
                                                                saveRecentSearch(u.name);
                                                                setFocused(false);
                                                                onCloseMobile?.();
                                                                navigate({ to: "/profile/$userId", params: { userId: profileParam } });
                                                            }}
                                                            className="flex items-center gap-3 px-4 py-2 hover:bg-surface-hover text-left transition-colors cursor-pointer"
                                                        >
                                                            <UserAvatar
                                                                src={u.avatar}
                                                                name={u.name || u.username}
                                                                className="w-7 h-7"
                                                                textClassName="text-[11px]"
                                                            />
                                                            <div className="flex flex-col min-w-0">
                                                                <span className="text-xs font-bold text-text truncate">
                                                                    {u.name}
                                                                </span>
                                                                <span className="text-[10px] text-text-muted truncate">
                                                                    {u.username} {u.game ? `• 🎮 ${u.game}` : ""}
                                                                </span>
                                                            </div>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Posts preview */}
                                        {(searchResults.posts || []).length > 0 && (
                                            <div className="flex flex-col pb-2">
                                                <p className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-faint flex items-center gap-1.5">
                                                    <FontAwesomeIcon icon={faFileLines} className="text-primary" />
                                                    <span>{t("search.discussionsAndPosts", { defaultValue: "Thảo luận & Bài viết" })} ({(searchResults.posts || []).length})</span>
                                                </p>
                                                {searchResults.posts.slice(0, 3).map((post) => {
                                                    const defaultAuthor = t("common.anonymous", { defaultValue: "Vô danh" });
                                                    const authorName = typeof post.author === "object" && post.author !== null ? (post.author.name || post.author.username || defaultAuthor) : (post.author || defaultAuthor);
                                                    return (
                                                        <button
                                                            key={post.id}
                                                            type="button"
                                                            onClick={() => {
                                                                saveRecentSearch(post.title || post.content.slice(0, 20));
                                                                setFocused(false);
                                                                onCloseMobile?.();
                                                                navigate({ to: "/post/$postId", params: { postId: String(post.id) } });
                                                            }}
                                                            className="flex flex-col gap-0.5 px-4 py-2 hover:bg-surface-hover text-left transition-colors cursor-pointer"
                                                        >
                                                            <span className="text-xs font-bold text-text line-clamp-1">
                                                                {post.title || post.content}
                                                            </span>
                                                            <span className="text-[10px] text-text-muted">
                                                                {post.communityName
                                                                    ? t("search.postedByIn", { author: authorName, community: post.communityName, defaultValue: `Đăng bởi ${authorName} trong ${post.communityName}` })
                                                                    : t("search.postedBy", { author: authorName, defaultValue: `Đăng bởi ${authorName}` })}
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Submit All Link */}
                                        <button
                                            type="button"
                                            onClick={() => handleExecuteSearch()}
                                            className="flex items-center justify-between px-4 py-3 bg-primary/10 hover:bg-primary/20 text-primary font-bold text-xs transition-colors cursor-pointer border-t border-border/40"
                                        >
                                            <span>{t("search.viewAllResultsFor", { count: searchResults.totalCount, value: trimmedValue, defaultValue: `Xem tất cả ${searchResults.totalCount} kết quả cho "${trimmedValue}"` })}</span>
                                            <FontAwesomeIcon icon={faArrowRight} className="text-xs" />
                                        </button>
                                    </>
                                )}
                            </div>
                        ) : (
                            /* Scenario B: Recent Searches when focused but value is empty */
                            <div className="flex flex-col py-2">
                                <div className="flex items-center justify-between px-4 pt-2 pb-1.5">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-faint flex items-center gap-1.5">
                                        <FontAwesomeIcon icon={faHistory} className="text-xs" />
                                        <span>{t("search.recentHistory", { defaultValue: "Lịch sử tìm kiếm" })}</span>
                                    </span>
                                    {recentSearches.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={clearRecentSearches}
                                            className="text-[10px] font-semibold text-text-faint hover:text-rose-500 transition-colors flex items-center gap-1 cursor-pointer"
                                        >
                                            <FontAwesomeIcon icon={faTrash} className="text-[9px]" />
                                            <span>{t("search.clearAll", { defaultValue: "Xóa tất cả" })}</span>
                                        </button>
                                    )}
                                </div>

                                <div className="flex flex-col">
                                    {recentSearches.length > 0 ? (
                                        recentSearches.map((item) => (
                                            <div
                                                key={item}
                                                className="group/item flex items-center justify-between px-4 py-2 text-xs hover:bg-surface-hover transition-colors"
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setValue(item);
                                                        handleExecuteSearch(item);
                                                    }}
                                                    className="flex items-center gap-2.5 flex-1 text-left min-w-0 cursor-pointer"
                                                >
                                                    <FontAwesomeIcon
                                                        icon={faMagnifyingGlass}
                                                        className="text-xs text-text-faint shrink-0"
                                                    />
                                                    <span className="truncate text-text-muted group-hover/item:text-text font-medium">
                                                        {item}
                                                    </span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => removeRecentSearch(item)}
                                                    aria-label={t("common.delete", { defaultValue: "Remove" })}
                                                    className="opacity-100 sm:opacity-0 sm:group-hover/item:opacity-100 sm:focus-visible:opacity-100 p-1 text-text-faint hover:text-rose-500 transition-opacity text-xs cursor-pointer ml-2"
                                                >
                                                    <FontAwesomeIcon icon={faXmark} />
                                                </button>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="px-4 py-3 text-xs text-text-faint italic">
                                            {t("search.noHistory", { defaultValue: "Chưa có lịch sử tìm kiếm." })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
