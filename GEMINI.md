# GEMINI WORKSPACE INSTRUCTIONS

See [AGENTS.md](./AGENTS.md) for frontend architecture, UI, and testing rules, and [../AGENTS.md](../AGENTS.md) for project-wide rules and [../.agents/skills/](../.agents/skills/).

## Core Directives
- Follow `./AGENTS.md` and `../AGENTS.md` for all architecture, typing, UI, and verification rules.
- Reuse shared primitives in `src/shared/components/ui/` and `@/shared/utils/cn` for class merging.
- Use `@phosphor-icons/react` via `AppIcon` (`src/shared/components/ui/Icon.tsx`) and custom SVGs in `src/shared/components/ui/BrandIcons.tsx`.
- Verify work with `pnpm tsc --noEmit && pnpm test && pnpm build`.
