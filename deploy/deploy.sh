#!/bin/sh
# Build rồi đưa bản mới lên VPS (/opt/kidsland). Cần TTS_SSH trong .env.local (xem scripts/tts-vps.sh).
# Lần đầu: tạo /opt/kidsland/.env từ khoá VieNeu ngay trên VPS (khoá không đi qua máy này).
# File proxy (deploy/kidsland.caddy) chỉ chép lên khi chưa có; đổi nó thì chép tay rồi validate + reload Caddy chung.
set -eu
cd "$(dirname "$0")/.."
[ -f .env.local ] && TTS_SSH="${TTS_SSH:-$(sed -n 's/^TTS_SSH=//p' .env.local | tr -d '"')}"
: "${TTS_SSH:?Set TTS_SSH in .env.local}"
HOST=${TTS_SSH##* }            # user@host (last word)
SSH_OPTS=${TTS_SSH% *}         # options before it
npm run build
ssh $TTS_SSH 'mkdir -p /opt/kidsland/site && cd /opt/kidsland && [ -f .env ] || { grep "^VIENEU_API_KEY=" /opt/vieneu-tts/.env > .env && chmod 600 .env; }'
rsync -az --delete -e "ssh $SSH_OPTS" dist/ "$HOST:/opt/kidsland/site/"
rsync -az -e "ssh $SSH_OPTS" deploy/docker-compose.yml deploy/Caddyfile "$HOST:/opt/kidsland/"
ssh $TTS_SSH 'cd /opt/kidsland && docker compose up -d --force-recreate'  # Caddyfile is bind-mounted as a file: recreate so a new copy is seen
echo "Done → https://kidsland.csolution.com.vn"
