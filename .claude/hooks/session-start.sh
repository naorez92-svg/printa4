#!/bin/bash
# Installs dependencies quietly, and only when they are missing.
set -uo pipefail

# Only run in Claude Code on the web (remote environment)
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

log=/tmp/session-setup.log
if [ -f beshvili/package.json ] && [ ! -d beshvili/node_modules ]; then
  if (cd beshvili && npm install --no-audit --no-fund) >"$log" 2>&1; then
    echo "beshvili dependencies installed."
  else
    echo "beshvili npm install failed. See $log"
  fi
fi
exit 0
