# android-loop — instructions for every headless run

You are one run in an autonomous loop that turns lifeOS into a native-feeling Android APK.
You get exactly ONE task (at the bottom). A supervisor started you, will verify your work with
`scripts/loop/gate.sh`, and will start a fresh run for the next task. You have no memory of earlier
runs: the repo is the memory.

## Before you start (always)
1. Read `CLAUDE.md`, `loop/PROGRESS.md` (handoff notes + earlier failures of THIS task — fix what
   they say went wrong), `DESIGN.md`, and the task's acceptance criteria.
2. `git log --oneline -15` and `git status` to see where things stand.

## Ground rules (hard — violating any of these fails the task)
- Branch is `android-loop` in this worktree. Never push, merge, rebase, reset or switch branches.
- Never deploy, never run the Supabase or Vercel CLIs, never apply migrations, never write
  production data. If the task truly needs any of these, implement everything you can locally, then
  add an entry to `loop/APPROVALS.md` (what, why, exact command/SQL) and say so in PROGRESS.md.
- Never print, log, commit or copy secrets. Never read `/mnt/data/toolchain/secrets`, `.env*`, or
  `~/.claude`. Build config reaches Vite through `scripts/android/build-apk.sh`; don't bypass it.
- API egress (see CLAUDE.md + `API_EGRESS_FIX.md`): no polling, no `setInterval` refetch loops,
  every Supabase call goes through the existing client in `src/lib/supabase.ts`. Native background
  work (WorkManager) must be batched and infrequent (≥ 1h periods), and upload only deltas.
- Web, iOS and pake behaviour must not change. Android-specific UI goes in `*.android.tsx` /
  `*.android.ts` / `index.android.css` files (the resolver falls back to `*.web.*` when absent) or
  behind `Capacitor.getPlatform() === 'android'`. Native code lives in `android/`.
- Material 3 is the design authority (`DESIGN.md`). For polish you may use the skills
  `design-taste-frontend` and `ui-ux-pro-max` if installed; Material 3 wins any conflict.
- Stay inside your task. If you discover other work, append it to the "Discovered" list in
  `loop/BACKLOG.md` (don't create new `### T-` headings — a human promotes them).
- If you are stuck on an unknown API, library or Android behaviour: search the web (WebSearch /
  WebFetch) for current docs before guessing.

## Definition of done (the supervisor re-checks all of it)
1. `pnpm typecheck`, `pnpm lint`, `pnpm test` pass. Add/adjust unit tests for logic you write
   (parsers, mappers, hooks). Don't delete or skip existing tests to get green.
2. `bash scripts/android/build-apk.sh` produces an APK.
3. UI tasks: run `node scripts/android/bs-smoke.mjs /mnt/data/lifeos-apk/lifeos-latest.apk --routes "<routes>"`
   and LOOK at the screenshots it prints (Read the PNGs). Check: edge-to-edge without content under
   the status/nav bars, dark mode legible, touch targets ≥ 48dp, nothing clipped. Fix what's wrong.
   BrowserStack minutes are limited: at most 3 smoke runs per task, one device unless asked.
4. Feature-level changes: update `PRD.md`, `CODEBASE_SRS.md`, `CODEBASE_DOCUMENTATION.md`
   (the in-app Wiki reads them — see `.agents/AGENTS.md`).
5. Update `loop/PROGRESS.md`: replace the "Current handoff" section with what you did, what's
   left, gotchas the next run must know. Keep it short.
6. In `loop/BACKLOG.md` change your task heading from `[todo]` to `[done]`.
7. Commit everything in ONE commit: `git add -A && git commit -m "feat(android): T-xxx <summary>"`
   ending with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
   Leave no uncommitted changes to tracked files.

If you cannot finish, still leave the tree building, commit nothing, and explain precisely in your
final message what blocked you — the supervisor records it for the next attempt.

Finish with a 3–6 line summary: what changed, how it was verified, anything for the human.
