import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type Rect = { x: number; y: number; w: number; h: number; label: string; price?: string };
export type Site = {
  image: string;
  width: number;
  height: number;
  targets: Record<string, Rect>;
};
export type Scene = { target: string; caption: string };
export type ShowcaseSpec = {
  id: string;
  hook: string;
  emoji?: string;
  scenes: Scene[];
  ctaTop: string;
  cta: string;
  url: string;
  brand: string;
  accent: string;
  voice?: string; // file in public/, e.g. "voix/2026-12-17.mp3"
  voiceDelay?: number; // frames
  music?: boolean;
};

export const SC = { HOOK: 75, SCENE: 90, CTA: 105 };
export const showcaseDuration = (s: ShowcaseSpec) => SC.HOOK + s.scenes.length * SC.SCENE + SC.CTA;

import "@fontsource/baloo-2/800.css";
const font = "'Baloo 2', 'Segoe UI', Arial, system-ui, sans-serif";

// Rounded "vector" 3D text: no box, no outline, just letters extruded in depth
const shade = (hex: string, k: number) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${c((n >> 16) & 255)},${c((n >> 8) & 255)},${c(n & 255)})`;
};
const extrude = (base: string, depth: number) =>
  Array.from({ length: depth }, (_, i) => `${(i + 1) * 0.35}px ${i + 1}px 0 ${shade(base, 0.62 - (i / depth) * 0.3)}`)
    .concat([`0 ${depth + 14}px 28px rgba(0,0,0,.6)`])
    .join(", ");

const Text3D: React.FC<{
  children: string;
  size: number;
  accent: string;
  enter: number;
  tilt?: number;
  depth?: number;
  drop?: number;
  shake?: number;
  upper?: boolean;
}> = ({ children, size, accent, enter, tilt = 10, depth = 12, drop = 0, shake = 0, upper }) => {
  const d = Math.max(3, Math.round((depth * size) / 100));
  return (
    <div style={{ perspective: 900 }}>
      <div
        style={{
          fontFamily: font,
          fontWeight: 800,
          fontSize: size,
          lineHeight: 1.02,
          letterSpacing: -0.5,
          textAlign: "center",
          textTransform: upper ? "uppercase" : undefined,
          color: "#ffffff",
          textShadow: extrude("#c9d6e6", d),
          opacity: enter,
          transform: `translateY(${drop}px) translateX(${shake}px) rotateX(${tilt}deg) scale(${0.55 + enter * 0.45})`,
        }}
      >
        {children.split(/(\*[^*]+\*)/g).map((p, i) =>
          p.startsWith("*") && p.endsWith("*") ? (
            <span key={i} style={{ color: accent, textShadow: extrude(accent, d) }}>
              {p.slice(1, -1)}
            </span>
          ) : (
            <span key={i}>{p}</span>
          )
        )}
      </div>
    </div>
  );
};

type Cam = { cx: number; cy: number; s: number; rx: number; ry: number; rz: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpCam = (a: Cam, b: Cam, t: number): Cam => ({
  cx: lerp(a.cx, b.cx, t),
  cy: lerp(a.cy, b.cy, t),
  s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), t)),
  rx: lerp(a.rx, b.rx, t),
  ry: lerp(a.ry, b.ry, t),
  rz: lerp(a.rz, b.rz, t),
});

const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

// Pick a zoom so the target fills a good part of the 1080px width
const zoomFor = (r: Rect) => Math.min(2.6, Math.max(1.15, 620 / r.w));

const buildKeyframes = (spec: ShowcaseSpec, site: Site) => {
  const W = site.width,
    H = site.height;
  const kf: { f: number; cam: Cam }[] = [
    { f: 0, cam: { cx: W / 2, cy: H / 2, s: 0.22, rx: 38, ry: -35, rz: 8 } },
    { f: SC.HOOK, cam: { cx: W / 2, cy: H / 2, s: 0.5, rx: 18, ry: -22, rz: 3 } },
  ];
  spec.scenes.forEach((sc, i) => {
    const r = site.targets[sc.target] || site.targets.hero;
    const c = center(r);
    const side = i % 2 === 0 ? 1 : -1;
    const start = SC.HOOK + i * SC.SCENE;
    const cam: Cam = { cx: c.x, cy: c.y, s: zoomFor(r), rx: 14, ry: 24 * side, rz: -2 * side };
    kf.push({ f: start + 26, cam });
    // slow push-in drift while we hold on the target
    kf.push({ f: start + SC.SCENE - 2, cam: { ...cam, s: cam.s * 1.08, ry: cam.ry * 0.7 } });
  });
  const end = SC.HOOK + spec.scenes.length * SC.SCENE;
  kf.push({ f: end + 30, cam: { cx: W / 2, cy: H / 2, s: 0.42, rx: 24, ry: 28, rz: -4 } });
  kf.push({ f: end + SC.CTA, cam: { cx: W / 2, cy: H / 2, s: 0.36, rx: 28, ry: 34, rz: -6 } });
  return kf;
};

const camAt = (kf: { f: number; cam: Cam }[], f: number): Cam => {
  if (f <= kf[0].f) return kf[0].cam;
  for (let i = 0; i < kf.length - 1; i++) {
    const a = kf[i],
      b = kf[i + 1];
    if (f <= b.f) {
      const t = Easing.inOut(Easing.cubic)((f - a.f) / (b.f - a.f));
      return lerpCam(a.cam, b.cam, t);
    }
  }
  return kf[kf.length - 1].cam;
};

const hl = (t: string, accent: string) =>
  t.split(/(\*[^*]+\*)/g).map((p, i) =>
    p.startsWith("*") && p.endsWith("*") ? (
      <span key={i} style={{ color: accent }}>
        {p.slice(1, -1)}
      </span>
    ) : (
      <span key={i}>{p}</span>
    )
  );

const CursorSvg: React.FC<{ size: number; press: number }> = ({ size, press }) => (
  <svg
    width={size}
    height={size * 1.35}
    viewBox="0 0 24 32"
    style={{ transform: `scale(${1 - press * 0.18})`, transformOrigin: "0 0", filter: "drop-shadow(0 6px 8px rgba(0,0,0,.55))" }}
  >
    <path d="M2 2 L2 26 L8.5 20 L13 30 L17 28.2 L12.6 18.6 L21 18.6 Z" fill="#fff" stroke="#111" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

export const Showcase: React.FC<{ spec: ShowcaseSpec; site: Site }> = ({ spec, site }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const total = showcaseDuration(spec);
  const kf = React.useMemo(() => buildKeyframes(spec, site), [spec, site]);
  const cam = camAt(kf, f);
  const accent = spec.accent;

  // which scene are we in
  const sceneIdx = Math.floor((f - SC.HOOK) / SC.SCENE);
  const inScenes = f >= SC.HOOK && sceneIdx < spec.scenes.length;
  const local = f - SC.HOOK - sceneIdx * SC.SCENE;
  const CLICK = 50;

  // click "press" pushes the page into depth, then springs back
  const press = inScenes
    ? interpolate(local, [CLICK - 2, CLICK + 1, CLICK + 14], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;

  // cursor travels between targets
  const tgt = (i: number) => center(site.targets[spec.scenes[Math.max(0, Math.min(i, spec.scenes.length - 1))].target] || site.targets.hero);
  let cur = { x: site.width * 0.55, y: site.height * 0.35 };
  if (inScenes) {
    const from = sceneIdx === 0 ? { x: site.width * 0.55, y: site.height * 0.35 } : tgt(sceneIdx - 1);
    const to = tgt(sceneIdx);
    const t = Easing.inOut(Easing.cubic)(interpolate(local, [8, 44], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
    // slight arc so it feels hand-moved
    cur = { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) - Math.sin(t * Math.PI) * 60 };
  } else if (f >= SC.HOOK) {
    cur = tgt(spec.scenes.length - 1);
  }
  const cursorOpacity = interpolate(f, [SC.HOOK - 5, SC.HOOK + 5, total - SC.CTA + 10, total - SC.CTA + 25], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const scene = inScenes ? spec.scenes[sceneIdx] : null;
  const rect = scene ? site.targets[scene.target] || site.targets.hero : null;
  const popS = scene ? spring({ frame: local - CLICK - 1, fps, config: { damping: 11, stiffness: 160 } }) : 0;
  const popOut = scene ? interpolate(local, [SC.SCENE - 10, SC.SCENE], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const isCard = scene ? scene.target.startsWith("card-") : false;
  const ring = scene ? interpolate(local, [CLICK, CLICK + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;

  const pageTransform = `rotateX(${cam.rx}deg) rotateY(${cam.ry}deg) rotateZ(${cam.rz}deg) translateZ(${-60 * press}px) scale(${cam.s}) translate(${-cam.cx}px, ${-cam.cy}px)`;

  // hook text
  const hookS = spring({ frame: f, fps, config: { damping: 12, stiffness: 170 } });
  const hookOut = interpolate(f, [SC.HOOK - 10, SC.HOOK], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const shake = f < 10 ? Math.sin(f * 3) * (10 - f) : 0;

  // caption per scene
  const capS = scene ? spring({ frame: local - 4, fps, config: { damping: 13, stiffness: 190 } }) : 0;
  const capOut = scene ? interpolate(local, [SC.SCENE - 8, SC.SCENE], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;

  // CTA
  const ctaStart = SC.HOOK + spec.scenes.length * SC.SCENE;
  const ctaL = f - ctaStart;
  const ctaS = spring({ frame: ctaL - 6, fps, config: { damping: 12, stiffness: 160 } });
  const ctaS2 = spring({ frame: ctaL - 16, fps, config: { damping: 12, stiffness: 160 } });
  const pulse = 1 + Math.sin(f / 5) * 0.035;

  const dim = f < SC.HOOK ? 0.55 : ctaL >= 0 ? interpolate(ctaL, [0, 20], [0, 0.82], { extrapolateRight: "clamp" }) : 0;

  return (
    <AbsoluteFill style={{ background: "#040812", overflow: "hidden" }}>
      {/* backdrop: glow + moving grid floor */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(1100px 900px at 50% 45%, ${accent}33 0%, #0a1430 45%, #03060d 100%)`,
        }}
      />
      <AbsoluteFill style={{ perspective: 900, perspectiveOrigin: "50% 30%" }}>
        <div
          style={{
            position: "absolute",
            left: -1000,
            right: -1000,
            top: 1150,
            height: 2400,
            transform: "rotateX(72deg)",
            transformOrigin: "50% 0",
            backgroundImage: `linear-gradient(${accent}55 2px, transparent 2px), linear-gradient(90deg, ${accent}55 2px, transparent 2px)`,
            backgroundSize: "120px 120px",
            backgroundPosition: `0 ${(f * 4) % 120}px`,
            maskImage: "linear-gradient(to bottom, black, transparent 70%)",
            opacity: 0.5,
          }}
        />
      </AbsoluteFill>

      {/* 3D stage */}
      <AbsoluteFill style={{ perspective: 1700, perspectiveOrigin: "50% 48%" }}>
        <div
          style={{
            position: "absolute",
            left: 540,
            top: 900,
            width: site.width,
            height: site.height,
            transformOrigin: "0 0",
            transformStyle: "preserve-3d",
            transform: pageTransform,
          }}
        >
          {/* page slab thickness (fake extrusion) */}
          {[6, 4, 2].map((d) => (
            <div
              key={d}
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 26,
                background: "#0b1a33",
                transform: `translateZ(${-d * 6}px)`,
                boxShadow: d === 6 ? `0 80px 160px rgba(0,0,0,.7), 0 0 120px ${accent}40` : undefined,
              }}
            />
          ))}
          <Img
            src={staticFile(site.image)}
            style={{
              position: "absolute",
              inset: 0,
              width: site.width,
              height: site.height,
              borderRadius: 26,
              outline: `3px solid ${accent}66`,
            }}
          />
          {/* reflective sheen sweeping across the page */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 26,
              background: `linear-gradient(115deg, transparent ${30 + ((f * 0.9) % 140) - 40}%, rgba(255,255,255,.10) ${40 + ((f * 0.9) % 140) - 40}%, transparent ${50 + ((f * 0.9) % 140) - 40}%)`,
              pointerEvents: "none",
            }}
          />

          {/* highlight glow on target */}
          {rect && local > 30 ? (
            <div
              style={{
                position: "absolute",
                left: rect.x - 10,
                top: rect.y - 10,
                width: rect.w + 20,
                height: rect.h + 20,
                borderRadius: 18,
                border: `${5 / cam.s}px solid ${accent}`,
                boxShadow: `0 0 ${40 / cam.s}px ${accent}`,
                opacity: interpolate(local, [30, 40], [0, 1], { extrapolateRight: "clamp" }) * popOut,
              }}
            />
          ) : null}

          {/* card pops out of the page in depth */}
          {rect && isCard && local >= CLICK ? (
            <div
              style={{
                position: "absolute",
                left: rect.x,
                top: rect.y,
                width: rect.w,
                height: rect.h,
                borderRadius: 14,
                backgroundImage: `url(${staticFile(site.image)})`,
                backgroundSize: `${site.width}px ${site.height}px`,
                backgroundPosition: `${-rect.x}px ${-rect.y}px`,
                transform: `translateZ(${popS * 140}px) scale(${1 + popS * 0.12})`,
                boxShadow: `0 ${30 * popS}px ${60 * popS}px rgba(0,0,0,.6), 0 0 ${50 * popS}px ${accent}aa`,
                outline: `${4 / cam.s}px solid ${accent}`,
                opacity: popOut,
              }}
            />
          ) : null}

          {/* click shockwave rings */}
          {scene && local >= CLICK ? (
            <>
              {[0, 0.35].map((delay, k) => {
                const p = Math.max(0, Math.min(1, ring - delay)) / (1 - delay);
                return (
                  <div
                    key={k}
                    style={{
                      position: "absolute",
                      left: cur.x,
                      top: cur.y,
                      width: 0,
                      height: 0,
                      transform: `translateZ(${30}px)`,
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        left: (-p * 140) / cam.s,
                        top: (-p * 140) / cam.s,
                        width: (p * 280) / cam.s,
                        height: (p * 280) / cam.s,
                        borderRadius: "50%",
                        border: `${(6 * (1 - p)) / cam.s + 0.5}px solid ${k ? "#fff" : accent}`,
                        opacity: 1 - p,
                      }}
                    />
                  </div>
                );
              })}
            </>
          ) : null}

          {/* cursor lives on the page so it follows the 3D camera */}
          <div
            style={{
              position: "absolute",
              left: cur.x,
              top: cur.y,
              transform: `translateZ(${60 - 40 * press}px)`,
              opacity: cursorOpacity,
            }}
          >
            <CursorSvg size={58 / cam.s} press={press} />
          </div>
        </div>
      </AbsoluteFill>

      {/* darken for hook / CTA readability */}
      <AbsoluteFill style={{ background: `rgba(3,6,13,${dim})` }} />
      <AbsoluteFill style={{ boxShadow: "inset 0 0 260px rgba(0,0,0,.85)" }} />

      {/* HOOK */}
      {f < SC.HOOK ? (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 70, opacity: hookOut }}>
          {spec.emoji ? (
            <div style={{ fontSize: 150, marginBottom: 10, transform: `scale(${hookS}) rotate(${(1 - hookS) * -30}deg)` }}>{spec.emoji}</div>
          ) : null}
          <Text3D size={112} accent={accent} enter={hookS} tilt={10 + Math.sin(f / 9) * 3} shake={shake} upper>
            {spec.hook}
          </Text3D>
        </AbsoluteFill>
      ) : null}

      {/* SCENE CAPTION (kept inside TikTok/Reels safe zone) */}
      {scene ? (
        <div style={{ position: "absolute", top: 230, left: 60, right: 60, display: "flex", justifyContent: "center", opacity: capOut }}>
          <Text3D size={84} accent={accent} enter={capS} tilt={12 + Math.sin(f / 11) * 3} drop={(1 - capS) * -60}>
            {scene.caption}
          </Text3D>
        </div>
      ) : null}

      {/* persistent URL, text only */}
      {f >= SC.HOOK && ctaL < 0 ? (
        <div style={{ position: "absolute", bottom: 430, width: "100%", display: "flex", justifyContent: "center" }}>
          <Text3D size={46} accent={accent} enter={1} tilt={8} depth={6}>
            {spec.url}
          </Text3D>
        </div>
      ) : null}

      {/* CTA */}
      {ctaL >= 0 ? (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 60, gap: 18 }}>
          <Text3D size={70} accent={accent} enter={ctaS} tilt={10}>
            {spec.ctaTop}
          </Text3D>
          <Text3D size={150} accent={accent} enter={ctaS} tilt={10 + Math.sin(f / 8) * 4} depth={18}>
            {`*${spec.brand}*`}
          </Text3D>
          <Text3D size={62} accent={accent} enter={ctaS2} tilt={10}>
            {spec.cta}
          </Text3D>
          <div style={{ marginTop: 50, transform: `scale(${pulse})` }}>
            <Text3D size={64} accent={accent} enter={ctaS2} tilt={10} depth={10}>
              {`*${spec.url}*`}
            </Text3D>
          </div>
        </AbsoluteFill>
      ) : null}

      {/* progress bar */}
      <div style={{ position: "absolute", top: 0, left: 0, height: 12, width: `${(f / total) * 100}%`, background: accent }} />

      {/* SOUND DESIGN */}
      {spec.music === true ? <Audio src={staticFile("sfx/music.wav")} volume={(fr) => (spec.voice ? 0.22 : 0.45) * Math.min(1, (total - fr) / 20)} /> : null}
      <Sequence from={0} durationInFrames={30}>
        <Audio src={staticFile("sfx/impact.wav")} volume={0.9} />
      </Sequence>
      {spec.scenes.map((_, i) => {
        const s = SC.HOOK + i * SC.SCENE;
        return (
          <React.Fragment key={i}>
            <Sequence from={s} durationInFrames={20}>
              <Audio src={staticFile("sfx/whoosh.wav")} volume={0.5} />
            </Sequence>
            <Sequence from={s + CLICK - 1} durationInFrames={8}>
              <Audio src={staticFile("sfx/click.wav")} volume={1} />
            </Sequence>
            <Sequence from={s + CLICK + 2} durationInFrames={8}>
              <Audio src={staticFile("sfx/pop.wav")} volume={0.55} />
            </Sequence>
          </React.Fragment>
        );
      })}
      <Sequence from={ctaStart} durationInFrames={20}>
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.5} />
      </Sequence>
      <Sequence from={ctaStart + 14} durationInFrames={40}>
        <Audio src={staticFile("sfx/ding.wav")} volume={0.6} />
      </Sequence>
      {spec.voice ? (
        <Sequence from={spec.voiceDelay ?? 6}>
          <Audio src={staticFile(spec.voice)} volume={1} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
