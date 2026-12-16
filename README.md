# Exoter Market — vidéos automatiques (Remotion)

Format : vidéo verticale 1080x1920, 30 i/s, 12-15 s, pour TikTok, Reels et YouTube Shorts.

## Installer (une seule fois, dans ce dossier)
    npm install

## Faire une vidéo
1. Écris un fichier dans `specs/` (copie un exemple). Les règles sont dans `PROMPT.md`.
2. `node scripts/render.mjs specs/ton-fichier.json`
3. La vidéo arrive dans `../Videos/<date> - <titre>/` avec `legende.txt` (légende, lien, hashtags, heure de sortie).

## Prévisualiser / modifier le design
    npx remotion studio src/index.ts

- Couleurs, nom et lien : `brand.json`
- Mise en page et animations : `src/Short.tsx`
