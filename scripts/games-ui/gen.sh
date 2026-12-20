#!/bin/zsh
# Vẽ ảnh thẻ cho danh sách Trò chơi bằng Codex (image_gen). Dùng: scripts/games-ui/gen.sh <id> [<id> ...]
# Ảnh gốc 1536x1024 ghi vào $OUT_DIR (mặc định .docs/games-ui/raw); scripts/games-ui/pack.sh cắt và nén vào public/assets/games/.
cd "${0:A:h}/../.."
ROOT=$PWD
OUT_DIR=${OUT_DIR:-$ROOT/.docs/games-ui/raw}
mkdir -p $OUT_DIR
STYLE=$ROOT/public/assets/mascot-maze/maps/map-1.webp
MASCOT=$ROOT/public/assets/mascots/bunny/idle/0.png
gen() {
  local id=$1 scene=$2; shift 2
  local out=$OUT_DIR/$id.png; rm -f $out
  local refs=(-i $STYLE -i $MASCOT); for r in "$@"; do refs+=(-i $r); done
  local prompt="Use the image_gen tool to create ONE image, 1536x1024 landscape, then save it as PNG to exactly: $out

It is the cover picture of one game card in a game menu for Vietnamese children aged 3-6.
Reference 1 (the cloud-island maze map) is the STYLE: bright kawaii cartoon, soft rounded shapes, clean dark-brown outlines, glossy candy colors, pastel sky and clouds, cheerful and cosy.
Reference 2 (the grey bunny) is the app's mascot, drawn in the app's character style.
Any further references show the real game; keep its characters, objects and look recognisable.

Scene: $scene

Rules:
- One clear focal subject in the centre, large and readable at small size; simple background that fades to soft pastel at the edges.
- Keep the bottom 20% calm and uncluttered (a title is placed on the card under the picture, not on it).
- NO text, letters (except where the scene says), numbers, logos, UI buttons, frames or borders.
- Child-safe, no brand characters.
Do not write any code or other files; only generate and save the image."
  codex exec -m gpt-6.1-terra --skip-git-repo-check -s workspace-write -C $OUT_DIR "$prompt" $refs < /dev/null > $OUT_DIR/$id.log 2>&1
  [ -f $out ] && echo "ok $id" || echo "FAILED $id (see $OUT_DIR/$id.log)"
}
A=$ROOT/public/assets
for id in "$@"; do case $id in
  dollhouse) gen $id "a cute pastel two-storey dollhouse cut open like a doll's house, small rooms with a bed, sofa, lamp and wallpaper being decorated; the grey bunny mascot happily placing a tiny armchair; paint roller and colour swatches nearby." ;;
  coloring) gen $id "a big sheet of paper on a little easel showing a cat in a garden, half coloured in bright crayons and half still black line art; crayons and a paint palette around it; the grey bunny mascot holding a crayon." $A/creative/pages/cat-garden.png ;;
  nails) gen $id "a cosy kawaii nail salon table: a child's hand with each fingernail painted a different pastel colour with tiny star and heart stickers, cute nail polish bottles in a row, sparkles; the grey bunny mascot as the friendly nail artist." ;;
  bunny-race) gen $id "the bunny running happily on a race track in a cartoon stadium, jumping over a small hurdle, carrots and flags along the track, confetti; keep the bunny and stadium look of the references." $A/bunny-race/bg/stadium-view.webp $A/bunny-race/bunny/idle.webp ;;
  maze) gen $id "a flower-garden maze seen from above with sandy paths; big rounded colourful letter blocks (A, B, C) walking along the path toward small cute houses; keep the look of the reference maze." $A/maze/maps/$(ls $A/maze/maps | head -1) ;;
  mascot-maze) gen $id "close-up of the cloud-island maze: a squishy white steamed-bun (bánh bao) character with a happy face walking along the sandy path toward its little bun-shaped house with a pink heart door, golden stars to collect, waterfalls and pink blossom trees." ;;
  xep-meo) gen $id "a cosy wooden floor with a pink zigzag rug; chunky clay-style sleeping cats shaped like puzzle blocks (a long black cat, a calico L-shaped cat, a grey striped cat, a small orange cat) fitting together on the rug like a puzzle, little Zz sleep marks; keep the cats from the game screenshot (ignore its text box and buttons)." /private/tmp/claude-501/s/574760474805/scratchpad/xepmeo-ref.png ;;
  statue) gen $id "a white plaster dragon statue on a craft table being painted with bright colours (half painted, half plain white), a paint palette and brushes, the grey bunny mascot holding a brush; keep the statue look of the references." $A/statues/thumbs/dragon.webp $A/statue-bg/workshop-1.webp ;;
  *) echo "unknown id $id" ;;
esac & done
wait
