#!/bin/bash
# Brings committed work to main, exactly as docs/SESSIONS.md asks: newest main, the full check, push, never with force. When somebody else pushes in the middle of the check, the check is worth nothing any more.
# It is stopped at once then and begins again with his work in it, instead of running to its end first.
# Usage: bash scripts/push.sh <area> <run id>      for example: bash scripts/push.sh screens s5m2
set -uo pipefail
area=${1:?area, the name of the status file}; id=${2:?id of this run}
cd "$(git rev-parse --show-toplevel)" || exit 1
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "Commit first."; exit 1; }
logs=$(mktemp -d)
for try in $(seq 1 30); do
  git fetch -q origin main
  # Not grep -q: it stops at the first match, and with pipefail a git show that is cut off counts as a failure.
  git show "origin/main:docs/status/$area.md" | grep "^Active run: $id" > /dev/null || { echo "Another run owns this area now. Nothing was pushed."; exit 2; }
  lock=$(git hash-object package-lock.json)
  git rebase -q origin/main || { git rebase --abort; echo "Conflict with main: rebase by hand."; exit 3; }
  [ "$(git hash-object package-lock.json)" = "$lock" ] || npm ci --prefer-offline > /dev/null 2>&1
  base=$(git rev-parse origin/main)
  set -m
  npm run -s typecheck > "$logs/types" 2>&1 & a=$!
  npm run -s test > "$logs/tests" 2>&1 & b=$!
  npm run -s build > "$logs/build" 2>&1 & c=$!
  set +m
  late=0
  while kill -0 $a 2>/dev/null || kill -0 $b 2>/dev/null || kill -0 $c 2>/dev/null; do
    sleep 3
    now=$(git ls-remote origin refs/heads/main 2>/dev/null | cut -f1)
    if [ -n "$now" ] && [ "$now" != "$base" ]; then late=1; for p in $a $b $c; do kill -- -$p 2>/dev/null; done; break; fi
  done
  bad=0; wait $a || bad=1; wait $b || bad=1; wait $c || bad=1
  [ $late = 1 ] && { echo "Somebody else has pushed. Again, with his work in it."; continue; }
  [ $bad = 1 ] && { echo "The check has failed, nothing was pushed:"; grep -hE 'error|FAIL|Error:|Tests ' "$logs"/* | head -20; exit 4; }
  git push -q origin HEAD:main 2> "$logs/push" && { echo "Pushed: $(git log -1 --format='%h %s')"; exit 0; }
done
exit 5
