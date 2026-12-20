---
name: ship-check
description: Final check before saying a change is done. Use after finishing any code change in this repo, and before every push.
---
# Ship check

1. `git status` and `git diff --stat`: only the intended files changed. Look for files you meant to
   add and did not, and for secrets (the repo is public).
2. Run the check for the app you touched, and only that one:
   - `beshvili`, `compass`, `mep-academy`: `npm run build` in that folder.
   - `hani-lashes`: `python3 build.py`, and confirm both output copies changed.
   - `maamen`: `pytest` in mock mode.
3. If the change affects a page, use it like a visitor, on a phone screen. Serve the build
   (`npx vite preview --port 4173 --strictPort` in the app folder; for `hani-lashes`,
   `python3 -m http.server 4173 -d hani-lashes/public`), then run
   `node .claude/skills/ship-check/smoke.cjs <output-dir> <url> [url...]` on the pages you touched.
   Fix every FAIL, look at each screenshot, and click through the flow you changed with Playwright.
   Stop the server you started. The build needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`;
   dummy values are enough for public pages. Screens behind login are not covered: say so.
4. Get one review from fresh eyes, also for a small change: send the `reviewer` agent the diff range and one line on what the
   change should do, not your opinion of it. Skip this for text-only edits. Check each finding
   yourself, fix the real ones, and do not start a second round unless a fix was large.
   For 3 or more changed files, the reviews in CLAUDE.md still apply.
5. After a push, run `git fetch` and `git show --stat origin/<branch>`. Confirm that the files you
   are about to report are really in that commit. A commit message proves nothing.
6. After a deploy, run the same script on the live URL, or read the deploy status. If you could not check, say so.
7. Report to Naor in short Hebrew: what changed, what was checked, what was not checked, and a
   direct link for every step that is left to him.
