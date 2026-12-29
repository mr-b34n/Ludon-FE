# Game Page Extensions Architecture

> Status: Foundation complete. Pilot pack **Hollow Knight** (`appid: 367520`, `slug: "hollow-knight"`) is implemented and registered in `GAME_EXTENSION_REGISTRY`.

## 1. Overview & Design Philosophy

Game Detail pages (`/game/$gameSlug`) share a single core layout (`GameDetail`, `GameHero`, `GameTabs`, `GameSidebar`, `GameOverviewTab`, `GamePatchNotesTab`, `GameDiscussionsTab`). Customizing individual flagship games uses a **Manifest + Scoped Tokens + Named Slots + Vite Lazy Import** model:

- **Zero-touch core**: Adding a new game theme means adding one folder under `frontend/src/features/game/extensions/packs/<slug>/` and registering its manifest entry in `registry.ts`.
- **Zero bundle bloat**: `registry.ts` only holds lightweight matchers (`appid`, `slugs`) and dynamic `() => import(...)` loaders. Visitors viewing unthemed games download zero bytes of any pack.
- **Zero CSS leak**: Theme variables are applied inline strictly on the `GameDetail` root wrapper (`data-game-extension` + `style`). Navigating away immediately restores Ludon's default theme.
- **Fault isolation**: Optional UI slots are wrapped in `Suspense` (`fallback={null}`) and a scoped `ErrorBoundary` so a broken extension widget never crashes the page.
- **No over-engineering**: No runtime plugin sandbox, arbitrary script execution, or forked `GameDetail` components.

## 2. Directory Layout

```text
frontend/src/features/game/extensions/
├── types.ts                # GamePageExtension, GameExtensionManifest, tokens, slots
├── themeStyle.ts           # SSR-safe CSS custom property & typography resolvers
├── validateExtension.ts    # Hex format, schema, registry uniqueness, WCAG contrast checks
├── registry.ts             # GAME_EXTENSION_REGISTRY, matcher, deduplicated async cache
├── useGameExtension.ts     # React hook: resolve, lazy-load, font load, race cancellation
├── ExtensionSlot.tsx       # Suspense + ErrorBoundary wrapper for named UI slots
├── index.ts                # Barrel exports
├── extensions.test.tsx     # Unit tests + automated CI guardrails for all registered packs
└── packs/                  # Individual game extension packs (added incrementally)
    └── <slug>/
        ├── index.ts        # Default export via defineGameExtension(...)
        └── *.tsx           # Optional slot components
```

## 3. Three-Tier `GamePageExtension` Contract

### Tier 1 — Color & Surface Tokens (Mandatory `dark` & `light`)

Every pack must define complete token sets for both `dark` and `light` modes:

| Token | Required | Purpose |
|---|---|---|
| `primary` | Yes | Main accent, active tab underline, primary button background, links |
| `primaryHover` | Yes | Hover state for primary buttons and links |
| `primaryForeground` | Yes | Text/icon color on `bg-primary` (enables dark ink on bright accents like gold/pale silver) |
| `primarySoft` | Yes | Soft tinted accent surface |
| `primaryGlow` | Yes | Subtle CSS glow / rgba shadow |
| `bg`, `surface`, `surfaceHover`, `surfaceInner` | No | Subtle mood tinting for page background and cards |
| `border`, `borderSubtle`, `borderStrong` | No | Subtle tinted borders matching the game's atmosphere |
| `heroAmbientGlow` | No | CSS gradient/color overlay behind the hero content |

Both `--app-*` and `--color-*` CSS custom properties are emitted on the scoped wrapper so Tailwind v4 utilities (`bg-primary`, `bg-primary/10`, `text-primary-foreground`, `bg-background`, `from-background`, `bg-surface`, `border-border`) and raw CSS referencing `--app-*` update together.

> **Semantic Color Guardrail**: Do not override global semantic colors (`emerald`, `amber`, `rose`) used for Metacritic scores, Joined/In Library states, and destructive actions. Users must retain consistent UI meaning across every game page.

### Tier 2 — Typography & Atmosphere (Optional)

- Reuse existing lazy-loaded `@fontsource/*` presets via `typography.titleFontPreset` (`"fantasy" | "serif" | "mono" | "pixel" | "gothic"`), loaded on demand through `loadBioFont` from `src/features/profile/bio/fonts.ts`.
- Provide `typography.loadCustomFont` + `typography.titleFontFamily` for bespoke fonts when needed.
- Add subtle `typography.titleClassName` styling (tracking, soft drop shadow) on the hero `<h1>` title.

### Tier 3 — Named UI Slots (Optional)

Core exposes three stable slot mount points:

- `HeroAtmosphere`: `aria-hidden`, `pointer-events-none` decorative layer inside the hero backdrop (e.g., drifting motes, subtle vignette, scanlines). Must honor `prefers-reduced-motion`.
- `HeroTitleOrnament`: decorative divider/emblem immediately below the `<h1>` game title.
- `SidebarWidget`: optional game-specific widget rendered immediately below Ludon's Community card (keeping Community CTA consistently first).

Each slot receives `{ game, theme }` and is isolated by `ExtensionSlotErrorBoundary` + `Suspense`.

## 4. Guardrails & Automated Validation

`validateGameExtension` and `validateRegistryManifests` enforce:

1. **Identity**: `id` is non-empty kebab-case (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`) and matches manifest `id`; `name` is non-empty.
2. **Registry Uniqueness**: No duplicate `id`, `appid`, or normalized `slug` across `GAME_EXTENSION_REGISTRY`. Every manifest specifies at least one positive integer `appid` or non-empty lowercase `slug`.
3. **Hex Format**: All color tokens (except `primaryGlow` and `heroAmbientGlow`) must be `#RGB` or `#RRGGBB`.
4. **WCAG 2.1 Contrast (per mode)**:
   - `primary` vs `primaryForeground` >= **4.5:1**
   - `primaryHover` vs `primaryForeground` >= **4.5:1**
   - `primary` vs effective `bg` >= **3.0:1**
   - When `bg` is overridden: `bg` vs Ludon default `text` >= **7.0:1**
   - When `surface` is overridden: `surface` vs Ludon default `text` >= **4.5:1**
5. **Dev vs Prod Behavior**: In development (`import.meta.env.DEV`), invalid packs log `console.warn`. In production, failed imports or crashing slots degrade gracefully to Ludon's default theme / `null`.
6. **Reduced Motion**: Any animated atmosphere slot must disable or freeze animations under `@media (prefers-reduced-motion: reduce)` / `motion-reduce:*`.

`extensions.test.tsx` automatically validates every manifest and loaded pack in `GAME_EXTENSION_REGISTRY` during CI.

## 5. Recipe: Adding a New Game Extension Pack

1. Create `frontend/src/features/game/extensions/packs/<slug>/index.ts`:
   ```ts
   import { defineGameExtension } from "../../types";

   export default defineGameExtension({
     id: "my-game",
     name: "My Game",
     themes: {
       dark: {
         primary: "#...",
         primaryHover: "#...",
         primaryForeground: "#...",
         primarySoft: "#...",
         primaryGlow: "rgba(..., 0.18)",
       },
       light: {
         primary: "#...",
         primaryHover: "#...",
         primaryForeground: "#...",
         primarySoft: "#...",
         primaryGlow: "rgba(..., 0.14)",
       },
     },
   });
   ```
2. Register the manifest in `frontend/src/features/game/extensions/registry.ts`:
   ```ts
   {
     id: "my-game",
     appids: [123456],
     slugs: ["my-game"],
     load: () => import("./packs/my-game"),
   }
   ```
3. Run verification:
   - `pnpm --dir frontend exec vitest run src/features/game`
   - `pnpm --dir frontend run lint`
   - `pnpm --dir frontend run build`
4. Visually inspect both Dark and Light modes and verify navigating away restores Ludon's default Electric Blue theme.

## 6. Rollout Roadmap

| Phase | Goal | Verification |
|---|---|---|
| **Phase 1: Foundation** *(done)* | Core types, scoped CSS var helper, validator, lazy registry, hook, `ExtensionSlot`, `primary-foreground` token, tests & docs | `vitest`, `lint`, `build` green; zero visual change on unthemed pages |
| **Phase 2: Pilot (`hollow-knight`)** *(done)* | Hand-crafted pack for Hollow Knight (see notes below) | Lazy JS/CSS chunk emitted, Dark/Light & WCAG checks pass |
| **Phase 3: Contrast Stress-Test** | Add 2–3 visually diverse flagship packs (e.g., *Cyberpunk 2077* bright yellow + dark ink, *Elden Ring* aged gold, *Valorant* crisp crimson) | Confirm zero core edits needed across contrasting palettes |
| **Phase 4: Scale (as needed)** | Genre presets, optional DB-backed Tier 1 JSON tokens for non-deploy tweaks, user toggle in Settings to disable custom game themes | Maintainability at 30+ games |

## 7. Saved Pilot Concept: Hollow Knight

- **Target**: `appid: 367520`, `slug: "hollow-knight"`
- **Theme Palette — City of Tears (Dark & Light, WCAG-verified)**:
  - **Dark**: deep rain-lit indigo (`#070E1A` / `#0E1A2E`) with Pale Soul silver-blue accent (`#CBE4FA`) and dark ink foreground (`#070E1A`).
  - **Light**: pale mist (`#EEF3FA` / `#F9FBFE`) with deep slate-indigo accent (`#1E4278`) and white foreground (`#FFFFFF`).
- **Atmosphere & Scoped Styling**: `[data-game-extension="hollow-knight"]` applies `Cinzel` section headings, subtle page-wide radial atmosphere wash, a tapered gradient active tab underline with centered diamond crest (no boxy shadows), carved filigree genre badges (`data-game-genre-badge="true"`), and subtle sidebar card borders without touching `<Post>` or patch-note card headers.
- **Slots Used**:
  - `HeroAtmosphere`: rising glowing Soul embers (`.hk-ember`, Grimm Troupe upward drift motion tinted with City of Tears Pale Soul colors; honors `prefers-reduced-motion`).
  - `HeroTitleOrnament`: gothic filigree SVG crest with `HALLOWNEST · CITY OF TEARS` caption.
  - `SidebarWidget`: clean Hallownest Lore Tablet with curated inscriptions and *"Rest at Bench"* quote cycling.
