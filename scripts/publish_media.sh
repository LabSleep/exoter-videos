#!/usr/bin/env bash
# Met la vidéo (et sa voix) sur la branche "media" du dépôt, qui ne garde QUE le dernier envoi
# (historique écrasé à chaque fois, donc le dépôt ne grossit pas), puis affiche l'URL publique.
# Usage : scripts/publish_media.sh "<chemin de la vidéo .mp4>" [voix.mp3]
set -euo pipefail
VIDEO="$1"; VOICE="${2:-}"
REPO_URL=$(git remote get-url origin)
NAME="$(basename "$VIDEO" .mp4 | tr -c 'A-Za-z0-9-\n' '-' | tr -s '-')-$(date +%H%M%S).mp4"
TMP=$(mktemp -d)
cp "$VIDEO" "$TMP/$NAME"
[ -n "$VOICE" ] && cp "$VOICE" "$TMP/voix-${NAME%.mp4}.mp3"
cd "$TMP"
git init -q -b media
git add -A
git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "media $NAME"
git push -q -f "$REPO_URL" media:media
cd - >/dev/null
rm -rf "$TMP"
OWNER_REPO=$(echo "$REPO_URL" | sed -E 's#.*github.com[/:]##; s#\.git$##')
echo "https://raw.githubusercontent.com/$OWNER_REPO/media/$NAME"
