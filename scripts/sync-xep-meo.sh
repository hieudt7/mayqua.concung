#!/bin/sh
# Copies the web build of "Xếp mèo" (Catmino, repo github.com/hieudt7/game-meow-meow, folder web/) into
# public/embed/xep-meo/, served as static files and shown full screen by src/features/xepmeo/XepMeoPage.tsx.
# Source defaults to ../game-meow-meow next to this repo; pass another path as the first argument.
# The Capacitor shell (vo/*.js) switches itself off in a browser: no store, ads or over-the-air updates run here.
set -eu
cd "$(dirname "$0")/.."
SRC="${1:-../game-meow-meow}/web/"
[ -f "$SRC/index.html" ] || { echo "Not found: $SRC/index.html" >&2; exit 1; }
rsync -a --delete \
  --exclude README.md --exclude 'capacitor*.json' --exclude 'cordova*.js' --exclude .DS_Store \
  "$SRC" public/embed/xep-meo/
echo "Synced $(git -C "$SRC" rev-parse --short HEAD 2>/dev/null || echo '?') → public/embed/xep-meo ($(du -sh public/embed/xep-meo | cut -f1))"
