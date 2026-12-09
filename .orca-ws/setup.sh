#!/bin/sh
# One-time setup for a new Orca workspace (git worktree).
# ~/.claude/scripts/orca-ws-wire.sh runs it in the worktree on the first agent session as
#   ORCA_ROOT_PATH=<original checkout> ORCA_WORKTREE_PATH=<new worktree> sh .orca-ws/setup.sh
# Safe to run again by hand.
#
# - node_modules, CLAUDE.local.md and data.json (the plugin settings) are copied from the
#   original checkout by Orca, listed in that checkout's .worktreeinclude (which is not
#   committed; it is in .git/info/exclude).
# - Dependencies are reinstalled only when this branch's package-lock.json differs from the
#   original checkout's, since the copied node_modules matches the latter.
# - main.js is always built, so the worktree can be loaded as a plugin right away.
# - Commands go through `mise x` so mise.toml's node version and
#   ELECTRON_SKIP_BINARY_DOWNLOAD apply.
set -eu

root="${ORCA_ROOT_PATH:?ORCA_ROOT_PATH is not set}"
wt="${ORCA_WORKTREE_PATH:-$(cd "$(dirname "$0")/.." && pwd)}"

[ "$root" = "$wt" ] && exit 0

cd "$wt"

if [ ! -d node_modules ] || ! cmp -s package-lock.json "$root/package-lock.json"; then
  echo "orca-ws setup: installing dependencies (npm ci)" >&2
  mise x -- npm ci
fi

echo "orca-ws setup: building main.js" >&2
mise x -- npm run build
