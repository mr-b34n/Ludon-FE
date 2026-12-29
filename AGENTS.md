# Frontend Workspace Guidelines

Primary frontend architecture and UI rules for AI coding agents. See [../AGENTS.md](../AGENTS.md) for project-wide rules, Docker/backend commands, and [../.agents/skills/](../.agents/skills/) for project skills.

## 1. Architecture & Shared Primitives
- **Framework**: React 19 (pure functional components with strict TypeScript)
- **Build System**: Vite 8 with `@tailwindcss/vite`
- **Routing**: `@tanstack/react-router` (typed file-based routes in `src/routes/`)
- **Data Fetching**: `@tanstack/react-query` v5 with centralized client in `src/shared/api/client.ts`
- **Global State**: `zustand` (fine-grained atomic selectors)
- **Styling**: Tailwind CSS v4 with design tokens in `src/App.css`
- **Shared UI Primitives**: Reuse `src/shared/components/ui/` (`TabBar`, `SearchInput`, `EmptyState`, `ErrorState`, `AppModal`, `ConfirmDialog`, `FilterChips`) and `cn()` (`@/shared/utils/cn`).
- **Icon System**: `@phosphor-icons/react` via `AppIcon` (`src/shared/components/ui/Icon.tsx`, pruned by `vite/plugins/phosphor-solid.ts`, guarded by `src/shared/components/ui/iconWeights.test.ts`) and custom SVGs in `src/shared/components/ui/BrandIcons.tsx`. Verify icon export names with `rg` against `node_modules/@phosphor-icons/react/dist/index.d.ts` (ESM package — do not use CJS `node -e "require(...)"`).

## 2. Mandatory Coding & Verification Rules
1. **Repository First**: Inspect existing code and reuse established patterns and shared primitives before writing new code.
2. **Minimal Change**: Make surgical, minimal changes; do not reformat or refactor unrelated files.
3. **Zero Hardcoded Colors**: Strictly use verified semantic design tokens from `src/App.css`.
4. **Strict Dependency Guard**: Do not install new third-party UI libraries without explicit instruction.
5. **No `any` in TypeScript**: Use explicit types or `unknown` with type guards.
6. **Verification Required**: Run `pnpm tsc --noEmit`, `pnpm test`, and `pnpm build` (and `src/shared/components/ui/iconWeights.test.ts` after icon changes).

## 3. Icons & Tailwind v4 Tokens
- **Icon conventions**: Use `SquaresFour` (`weight="fill"`) for Overview tabs/nav and `Funnel` (`weight="fill"`) for Filter controls. Run `src/shared/components/ui/iconWeights.test.ts` after icon changes.
- **Verified semantic tokens**: Never invent unverified tokens like `border-border-muted`; always check `@theme` in `src/App.css`. Core verified tokens: `bg-bg`, `bg-surface`, `bg-surface-inner`, `bg-surface-hover`, `bg-surface-active`, `border-border`, `border-border-subtle`, `border-border-strong`, `border-border-hover`, `divide-divider-primary`, `divide-divider-secondary`, `text-text`, `text-text-muted`, `text-text-faint`, `bg-primary`.
- **Breakpoints**: No `xs:` breakpoint exists in this project (`hidden xs:flex` hides elements at all widths); use standard `sm:` / `md:` / `lg:`.

## 4. UI, Visual & Interaction Guardrails
- **Minimal dark gaming UI**: Prioritize typography, spacing, and vertical/tabular alignment over decorative clutter. Avoid blurred artwork backdrops, glowing shadows, nested bordered pills/cards, decorative corner badges, hover title-color shifts, and lift/zoom/scale animations on cards or images. Avoid duplicate CTAs across Hero and Sidebar, redundant counters (`x / total`), and verbose subtitles under tab headings. Keep icon-only toggles lightweight without heavy boxes when placed beside media.
- **Borders vs. borderless surfaces**:
  - In **compact narrow rails/sidebars (`~320–380px`)**, prefer hairline matrices/dividers (`divide-y divide-divider-secondary`) and subtle icon buttons over stacked `rounded-xl` cards or ALL-CAPS eyebrows.
  - In **Community cards and Manage views**, prefer borderless elevation (`bg-surface` / `bg-surface-inner`, `gap`, `focus:ring-2`) over outer/divider borders (`border`, `divide-y`).
- **Interaction states**: Use a dark neutral default, subtle `transition-colors` on hover, and a subtle left-edge accent indicator for selected rows. Hide empty metrics/progress bars (e.g., achievements when `total === 0`) while preserving column alignment.
- **`TabBar` & error copy**: Reuse `@/shared/components/ui/TabBar` (`variant="segmented"`, `w-fit` when inline). Keep filter/member tabs label-only without dynamic uncached count badges (prevents horizontal jump). Use scoped i18n error keys per view/query (e.g., `membersLoadError`) rather than reusing parent resource errors (e.g., `community.loadError`).
- **Sticky bars**: Any `sticky top-0` bar above scrolling feeds/lists must cover the full row width with `bg-bg/95 backdrop-blur-md` (plus matching `pt/pb/-mt/-mb` if needed) so content never peeks through.
- **Safe & destructive actions**: Never hide a destructive toggle (e.g., `Leave Community`) behind a passive status label (`Joined`) — navigate to the destination or make it explicit. Render irreversible actions (delete, kick/ban) as clearly labeled buttons with inline 2-step `Cancel` / `Confirm` confirmation, never as tiny unlabeled icons.

## 5. CSS Scroll, Embeds & Steam Media
- **Horizontal scroll**: Never call `Element.scrollIntoView()` on mount or for horizontal-only strips; skip initial mount via a ref and scroll only the strip container (`strip.scrollTo({ left, behavior: "smooth" })`).
- **Overflow strips & fade masks**: Inside `overflow-x-auto` strips, ensure `px`/`pt`/`scroll-px` > `outlineWidth + outlineOffset`, `pb` clears the scrollbar track, and `gap` > sum of adjacent outer extents. Never apply `.scroll-fade-mask` unconditionally to `w-fit` containers.
- **External `<iframe>` embeds**: `frontend/index.html` sets `<meta name="referrer" content="no-referrer" />`. Always set `referrerPolicy="strict-origin-when-cross-origin"` (and the `origin` query param for YouTube) on external video/media iframes to avoid Error 153 / 503.
- **Steam artwork**: Newer titles (e.g., Wuthering Waves `appid: 3513350`) use hashed `store_item_assets/steam/apps/<appid>/<hash>/header.jpg` URLs (unhashed `/header.jpg` returns 404). Use `buildSteamArtworkCandidates` (`src/features/steam/utils/steamLinkHelpers.ts`) plus lazy `gamesApi.getExternalData(appid)` on `onError`. Use uniform `aspect-[460/215]` + `object-contain` slots with crisp corners (`rounded`, ~4px) and demote 1:1 Steam icon URLs (`capsule_sm_120`, `media.steampowered.com/.../apps/`).

## 6. React 19, TanStack Query & Vitest
- **Effects**: Respect `react-hooks/set-state-in-effect`: derive state or call `setState` only in async/event callbacks.
- **Auth-scoped Query keys**: Include `viewerId` (`currentUser?.id ?? "guest"`) in TanStack Query keys for `OptionalJwtAuthGuard` endpoints returning user-dependent flags (`isLeader`, `isJoined`, etc.) so auth hydration never serves stale guest cache.
- **Vitest SSR environment**: Vitest runs without `jsdom` or `@testing-library/react`: standalone SSR tests use `react-dom/server` (`renderToStaticMarkup`) and `translate(...)` without `<QueryClientProvider>`. Check existing tests before adding unconditional `useQuery`/`useQueryClient` hooks to leaf components; keep queries in parent containers or lazy event handlers.
