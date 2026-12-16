// Usage : node scripts/render.mjs specs/<fichier>.json [autres specs...]
// Chaque vidéo va dans  VIDEOS_DIR/<date> - <titre>/  avec la vidéo .mp4, legende.txt et spec.json
// VIDEOS_DIR vaut par défaut ../Videos (le dossier Videos à côté du projet)
// Format "showcase" (défaut) : page d'accueil du site en 3D, curseur, voix off. Format "short" : texte animé.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";

const brand = JSON.parse(fs.readFileSync("brand.json", "utf8"));
const site = JSON.parse(fs.readFileSync("public/site.json", "utf8"));
const videosDir = path.resolve(process.env.VIDEOS_DIR || "../Videos");
const files = process.argv.slice(2);
if (!files.length) { console.error("Donne au moins un fichier spec JSON"); process.exit(1); }

const clean = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/\*/g, "").replace(/[^A-Za-z0-9 -]/g, " ").replace(/\s+/g, " ").trim().slice(0, 50).trim();

const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const browserExecutable = process.env.BROWSER_EXECUTABLE || null;

for (const file of files) {
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const showcase = (raw.format || "showcase") === "showcase";
  for (const sc of raw.scenes || []) {
    if (!site.targets[sc.target]) throw new Error(`Cible inconnue "${sc.target}" (voir public/site.json)`);
  }
  const spec = showcase
    ? { brand: brand.name, url: brand.url, accent: brand.palettes[0].accent, ...raw }
    : { brand: brand.name, url: brand.url, palette: brand.palettes[raw.paletteIndex ?? 0], ...raw };
  if (spec.voice && !fs.existsSync(path.join("public", spec.voice))) {
    console.warn(`Voix ${spec.voice} introuvable : rendu sans voix`); delete spec.voice;
  }
  const name = `${raw.date} - ${clean(raw.title || raw.hook)}`;
  const folder = path.join(videosDir, name);
  fs.mkdirSync(folder, { recursive: true });
  const inputProps = showcase ? { spec, site } : { spec };
  const composition = await selectComposition({ serveUrl, id: showcase ? "Showcase" : "Short", inputProps, browserExecutable });
  const out = path.join(folder, `${name}.mp4`);
  await renderMedia({ composition, serveUrl, codec: "h264", outputLocation: out, inputProps,
    crf: 20, x264Preset: "veryfast", audioBitrate: "192k", browserExecutable });
  const legende = [
    `Date de sortie prévue : ${raw.date} à ${raw.postTime || "18:00"} (heure de Paris)`,
    "", "LÉGENDE :", raw.caption, "", brand.fullLink, "", (raw.hashtags || []).join(" "),
    "", "TITRE YOUTUBE SHORTS :", raw.youtubeTitle || raw.title || "",
    ...(raw.voiceText ? ["", "TEXTE DE LA VOIX OFF :", raw.voiceText] : []),
  ].join("\n");
  fs.writeFileSync(path.join(folder, "legende.txt"), legende);
  fs.copyFileSync(file, path.join(folder, "spec.json"));
  console.log("OK", out);
}
