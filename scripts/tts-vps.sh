#!/bin/sh
# Opens an SSH tunnel 127.0.0.1:8808 → the VieNeu-TTS container on the VPS (it has no public port), so `npm run dev`
# reaches it through the /tts proxy. Needs in .env.local (git-ignored):
#   TTS_SSH="-i ~/.ssh/<key> -o IdentitiesOnly=yes root@<vps-ip>"   # ssh options + target
#   TTS_API_KEY=...                                                 # VIENEU_API_KEY from /opt/vieneu-tts/.env on the VPS
set -eu
cd "$(dirname "$0")/.."
[ -f .env.local ] && TTS_SSH="${TTS_SSH:-$(sed -n 's/^TTS_SSH=//p' .env.local | tr -d '"')}"
: "${TTS_SSH:?Set TTS_SSH in .env.local (see scripts/tts-vps.sh)}"
# The container's address on the Docker network "proxy" can change when it restarts, so look it up each time.
IP=$(ssh $TTS_SSH "docker inspect -f '{{(index .NetworkSettings.Networks \"proxy\").IPAddress}}' vieneu-tts")
echo "VieNeu-TTS (VPS) → http://127.0.0.1:8808  (Ctrl+C to close)"
exec ssh -N -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -L 127.0.0.1:8808:"$IP":8000 $TTS_SSH
