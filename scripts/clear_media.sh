#!/usr/bin/env bash
# Retire la vidéo de GitHub : remplace la branche "media" par un commit vide (plus aucune vidéo dedans).
set -euo pipefail
REPO_URL=$(git remote get-url origin)
TMP=$(mktemp -d); cd "$TMP"
git init -q -b media
echo "Vidéos temporaires : supprimées dès que Metricool les a copiées." > README.md
git add -A && git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit -qm "media vidée"
git push -q -f "$REPO_URL" media:media
cd - >/dev/null; rm -rf "$TMP"
echo "Branche media vidée"
