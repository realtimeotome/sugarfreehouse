<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project Spec & Commit Workflow Rules

- Whenever you finish implementing a feature, archive, or meaningful milestone and prepare to commit, **always update Section `0. 현재 진행 현황 & 다음 할 일` at the top of `PROJECT_SPEC.md`** (date, completed checkboxes, next items, and any newly added `LOCAL_BACKUP_KEYS` or architecture notes) in the same commit so the spec stays an accurate, cross-review-ready snapshot.
- Whenever you add a new `localStorage`-backed archive or dataset, always register its storage keys in `LOCAL_BACKUP_KEYS` in `src/lib/localStorageSafety.ts` and check the boolean return value of `safeLocalStorageSet` to prevent state/storage drift.
- Whenever you add a new interior archive room (e.g. `My Recipes`, `Beauty & Scent`, etc.), also update the `P.04` room directory (`roomItems`) inside `src/components/ManualModal.tsx` so `SUGARFREE ZINE` stays synchronized with the house.
- **Curated Cutout Library (`public/images/cutouts/INDEX.md`)**: Whenever designing a new page, archive, widget, or decorative UI that benefits from photographic cutouts, first check `public/images/cutouts/INDEX.md` (which catalogs all WebP assets in both `public/images/cutouts/` and `public/images/manual/`) and pick **only naturally fitting** items. **Never force-fit mismatched cutouts just because they exist in the library** — if a needed object, photo, or visual vibe is missing, proactively ask the user to provide new PNG/image assets before settling for a poor substitute.
- **Design & Mood Reference Vault (`docs/references/INDEX.md`)**: All 42 user-provided design/mood references (`fav-01`~`fav-13` core favorites + `ref-01`~`ref-29` Y2K/retrofuturism/Japanese-magazine/2000s-Aqua moodboard) are archived outside `public/` in `docs/references/`. Consult them for editorial rhythm, whitespace, and visual tone (never 1:1 copying).
- **Conventional Commit Prefixes (Updates Widget Tags)**: Always start commit messages with a conventional prefix (`feat:`, `fix:`, `ui:`, `style:`, `docs:`, `refactor:`, `perf:`, `chore:`) because `src/data/updates.ts` (`parseCommitSubject`) parses these prefixes into the `FEAT` / `FIX` / `UI` / `DOCS` category badges displayed in the desktop Updates modal (commits without a prefix fall back to `UPDATE`).
