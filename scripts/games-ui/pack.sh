#!/bin/sh
# Cắt ảnh Codex (1536x1024) về 720x480 và nén webp vào public/assets/games/<id>.webp. Dùng: scripts/games-ui/pack.sh [id ...]
set -eu
cd "$(dirname "$0")/../.."
RAW=${OUT_DIR:-.docs/games-ui/raw}
mkdir -p public/assets/games
IDS=${*:-$(ls "$RAW" | sed -n 's/\.png$//p')}
for id in $IDS; do
  magick "$RAW/$id.png" -resize 720x480^ -gravity center -extent 720x480 -strip "png:/tmp/games-ui-$id.png"
  cwebp -quiet -q 82 "/tmp/games-ui-$id.png" -o "public/assets/games/$id.webp"
  rm -f "/tmp/games-ui-$id.png"
  echo "$id → public/assets/games/$id.webp ($(du -k "public/assets/games/$id.webp" | cut -f1) KB)"
done
