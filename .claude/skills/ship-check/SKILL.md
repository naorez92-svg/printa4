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
3. Follow the review rule in CLAUDE.md for larger changes.
4. After a push, run `git fetch` and `git show --stat origin/<branch>`. Confirm that the files you
   are about to report are really in that commit. A commit message proves nothing.
5. After a deploy, open the live URL or read the deploy status. If you could not check, say so.
6. Report to Naor in short Hebrew: what changed, what was checked, what was not checked, and a
   direct link for every step that is left to him.
