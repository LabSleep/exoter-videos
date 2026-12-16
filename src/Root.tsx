import React from "react";
import { Composition } from "remotion";
import { Short, Spec, durationFor } from "./Short";
import { Showcase, ShowcaseSpec, Site, showcaseDuration } from "./Showcase";
import siteData from "../public/site.json";

const sample: Spec = {
  id: "exemple", style: "liste", hook: "Arrête de coder ton *inventaire* from scratch", emoji: "🛑",
  beats: ["Des systèmes *prêts à l'emploi*", "Des modèles 3D *optimisés*", "Vendus par des *devs* comme toi"],
  cta: "Achète et vends tes *assets Roblox Studio*", url: "exoter-market.vercel.app", brand: "Exoter Market",
  palette: { bg1: "#06101F", bg2: "#0B3A66", accent: "#13AFF0", text: "#FFFFFF" },
};

const showcaseSample: ShowcaseSpec = {
  id: "showcase-exemple",
  hook: "Envie de te faire de l'argent avec *Roblox* ?",
  emoji: "💸",
  scenes: [
    { target: "chip-3d", caption: "Des *maps*, des *modèles 3D*, des *scripts*" },
    { target: "card-cemetery-asset-hand-pain", caption: "À partir de *0 €*" },
    { target: "card-complete-slime-obby-game", caption: "Des jeux complets à *11,99\u00a0€*" },
    { target: "publish", caption: "Vends *tes créations*" },
  ],
  ctaTop: "Utilise",
  cta: "Prix *ultra compétitifs*",
  url: "exoter-market.vercel.app",
  brand: "Exoter Market",
  accent: "#13AFF0",
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Short"
      component={Short as unknown as React.FC<Record<string, unknown>>}
      width={1080} height={1920} fps={30}
      durationInFrames={durationFor(sample)}
      defaultProps={{ spec: sample }}
      calculateMetadata={({ props }) => ({ durationInFrames: durationFor((props as { spec: Spec }).spec) })}
    />
    <Composition
      id="Showcase"
      component={Showcase as unknown as React.FC<Record<string, unknown>>}
      width={1080} height={1920} fps={30}
      durationInFrames={showcaseDuration(showcaseSample)}
      defaultProps={{ spec: showcaseSample, site: siteData as Site }}
      calculateMetadata={({ props }) => ({ durationInFrames: showcaseDuration((props as { spec: ShowcaseSpec }).spec) })}
    />
  </>
);
