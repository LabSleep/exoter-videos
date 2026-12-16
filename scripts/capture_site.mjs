// Capture la page d'accueil actuelle d'Exoter Market (sans Chrome, avec Playwright)
// et met à jour public/site-accueil.png + public/site.json (positions des boutons et des produits).
// Usage : node scripts/capture_site.mjs
import { chromium } from "playwright-core";
import fs from "node:fs";

const URL = "https://exoter-market.vercel.app/";
const DPR = 1.5;
const browser = await chromium.launch(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: DPR, locale: "fr-FR" });
await page.goto(URL, { waitUntil: "networkidle", timeout: 60000 });
await page.waitForTimeout(1500);
// cookie banner: choose the privacy-preserving option, then it disappears from the capture
const essential = page.getByRole("button", { name: /essential only|essentiels|refuser|decline/i });
if (await essential.count()) { await essential.first().click(); await page.waitForTimeout(600); }
await page.mouse.move(1279, 719);

const data = await page.evaluate(() => {
  const R = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; };
  const out = { targets: {}, products: [] };
  const s = document.querySelector("input"); if (s) out.targets.search = { ...R(s), label: "Barre de recherche" };
  const h1 = document.querySelector("h1"); if (h1) out.targets.hero = { ...R(h1), label: "Titre principal" };
  const map = { "Publish": "publish", "Sign up": "signup", "My portfolio": "portfolio", "Games": "chip-games", "Maps": "chip-maps",
    "3D Models": "chip-3d", "Scripts": "chip-scripts", "UI": "chip-ui", "Systems": "chip-systems", "Avatars": "chip-avatars",
    "Animation": "chip-animation", "Trending": "tab-trending", "Top rated": "tab-toprated", "Latest": "tab-latest" };
  for (const e of document.querySelectorAll("a,button")) {
    const t = e.innerText.trim(); if (map[t] && !out.targets[map[t]]) out.targets[map[t]] = { ...R(e), label: t };
  }
  const imgs = [...document.querySelectorAll("main img")].filter((i) => i.getBoundingClientRect().width > 150);
  imgs.forEach((img) => {
    let c = img; for (let k = 0; k < 6 && c.parentElement; k++) { c = c.parentElement; if (/€|Free/.test(c.innerText || "") && c.innerText.length > 20) break; }
    const lines = (c.innerText || "").split("\n").map((l) => l.trim()).filter(Boolean);
    const price = lines.find((l) => /€|Free/.test(l)) || "";
    const title = lines.find((l) => l !== price && l.length > 3) || "Produit";
    out.products.push({ ...R(img), title, price, href: (c.closest("a") || {}).href || "" });
  });
  out.pageWidth = document.documentElement.clientWidth;
  out.pageHeight = document.documentElement.scrollHeight;
  return out;
});

await page.screenshot({ path: "public/site-accueil.png", fullPage: true, clip: { x: 0, y: 0, width: data.pageWidth, height: Math.min(data.pageHeight, 1400) } });
await browser.close();

const slug = (t) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
const k = (r) => ({ x: Math.round(r.x * DPR), y: Math.round(r.y * DPR), w: Math.round(r.w * DPR), h: Math.round(r.h * DPR) });
const targets = {};
for (const [key, r] of Object.entries(data.targets)) targets[key] = { ...k(r), label: r.label };
for (const p of data.products) {
  const price = /free/i.test(p.price) ? "Gratuit" : p.price.replace("€", "").trim().replace(".", ",") + " €";
  let key = "card-" + slug(p.title); while (targets[key]) key += "-2";
  targets[key] = { ...k(p), label: p.title, price, href: p.href };
}
const site = {
  image: "site-accueil.png",
  width: Math.round(data.pageWidth * DPR),
  height: Math.round(Math.min(data.pageHeight, 1400) * DPR),
  capturedAt: new Date().toISOString().slice(0, 10),
  targets,
};
const old = fs.existsSync("public/site.json") ? JSON.parse(fs.readFileSync("public/site.json", "utf8")) : { targets: {} };
const oldProducts = Object.values(old.targets).filter((t) => t.price).map((t) => `${t.label} (${t.price})`);
const newProducts = Object.values(targets).filter((t) => t.price).map((t) => `${t.label} (${t.price})`);
fs.writeFileSync("public/site.json", JSON.stringify(site, null, 1));
console.log("Produits :", newProducts.join(" | "));
console.log("Nouveaux depuis la dernière capture :", newProducts.filter((p) => !oldProducts.includes(p)).join(" | ") || "aucun");
console.log("Cibles disponibles :", Object.keys(targets).join(", "));
