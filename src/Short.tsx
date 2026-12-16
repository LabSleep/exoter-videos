import React from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
  Easing,
} from "remotion";

export type Palette = { bg1: string; bg2: string; accent: string; text: string };

export type Spec = {
  id: string;
  style: "liste" | "question" | "pov" | "avant-apres";
  hook: string; // 0-2.5 s, the scroll-stopper
  beats: string[]; // 3-5 punchy lines
  cta: string; // final call to action
  url: string;
  brand: string;
  palette: Palette;
  emoji?: string;
};

export const HOOK_FRAMES = 75; // 2.5 s
export const BEAT_FRAMES = 66; // 2.2 s
export const CTA_FRAMES = 105; // 3.5 s

export const durationFor = (spec: Spec) =>
  HOOK_FRAMES + spec.beats.length * BEAT_FRAMES + CTA_FRAMES;

const font =
  "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, system-ui, sans-serif";

const Background: React.FC<{ p: Palette }> = ({ p }) => {
  const f = useCurrentFrame();
  const angle = 160 + Math.sin(f / 60) * 20;
  const gridShift = (f * 1.2) % 80;
  return (
    <AbsoluteFill
      style={{ background: `linear-gradient(${angle}deg, ${p.bg1} 20%, ${p.bg2} 100%)` }}
    >
      <AbsoluteFill
        style={{
          opacity: 0.12,
          backgroundImage: `linear-gradient(${p.accent} 2px, transparent 2px), linear-gradient(90deg, ${p.accent} 2px, transparent 2px)`,
          backgroundSize: "80px 80px",
          backgroundPosition: `0 ${gridShift}px`,
          maskImage: "linear-gradient(to bottom, transparent 0%, black 60%, transparent 100%)",
        }}
      />
      {/* floating studs, a nod to Roblox bricks */}
      {[0, 1, 2, 3, 4].map((i) => {
        const x = (i * 237 + 90) % 1000;
        const y = 1920 - ((f * (1.5 + i * 0.4) + i * 400) % 2200);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 70 + i * 14,
              height: 70 + i * 14,
              borderRadius: 18,
              border: `4px solid ${p.accent}`,
              opacity: 0.18,
              transform: `rotate(${f * (0.6 + i * 0.2)}deg)`,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const Pop: React.FC<{ children: React.ReactNode; delay?: number }> = ({ children, delay = 0 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: f - delay, fps, config: { damping: 12, stiffness: 180 } });
  return (
    <div style={{ transform: `scale(${0.6 + s * 0.4}) translateY(${(1 - s) * 60}px)`, opacity: s }}>
      {children}
    </div>
  );
};

const Hook: React.FC<{ spec: Spec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const shake = f < 10 ? Math.sin(f * 3) * (10 - f) : 0;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 80 }}>
      <Pop>
        <div
          style={{
            fontFamily: font,
            fontWeight: 900,
            fontSize: 104,
            lineHeight: 1.05,
            color: spec.palette.text,
            textAlign: "center",
            textTransform: "uppercase",
            transform: `translateX(${shake}px)`,
            textShadow: `0 8px 0 rgba(0,0,0,.35), 0 0 40px ${spec.palette.accent}55`,
          }}
        >
          {spec.emoji ? <div style={{ fontSize: 150, marginBottom: 20 }}>{spec.emoji}</div> : null}
          {highlight(spec.hook, spec.palette.accent)}
        </div>
      </Pop>
    </AbsoluteFill>
  );
};

// *word* in the text gets the accent color
const highlight = (t: string, accent: string) =>
  t.split(/(\*[^*]+\*)/g).map((part, i) =>
    part.startsWith("*") && part.endsWith("*") ? (
      <span key={i} style={{ color: accent }}>
        {part.slice(1, -1)}
      </span>
    ) : (
      <span key={i}>{part}</span>
    )
  );

const Beat: React.FC<{ text: string; index: number; total: number; spec: Spec }> = ({
  text,
  index,
  total,
  spec,
}) => {
  const f = useCurrentFrame();
  const out = interpolate(f, [BEAT_FRAMES - 8, BEAT_FRAMES], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const label =
    spec.style === "liste"
      ? `${index + 1}/${total}`
      : spec.style === "avant-apres"
      ? index < total / 2
        ? "AVANT"
        : "APRÈS"
      : spec.style === "pov"
      ? "POV"
      : "→";
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 90, opacity: out }}>
      <Pop>
        <div
          style={{
            display: "inline-block",
            padding: "14px 34px",
            borderRadius: 999,
            background: spec.palette.accent,
            color: spec.palette.bg1,
            fontFamily: font,
            fontWeight: 900,
            fontSize: 48,
            marginBottom: 40,
          }}
        >
          {label}
        </div>
      </Pop>
      <Pop delay={4}>
        <div
          style={{
            fontFamily: font,
            fontWeight: 800,
            fontSize: 84,
            lineHeight: 1.12,
            color: spec.palette.text,
            textAlign: "center",
            textShadow: "0 6px 0 rgba(0,0,0,.3)",
          }}
        >
          {highlight(text, spec.palette.accent)}
        </div>
      </Pop>
    </AbsoluteFill>
  );
};

const Cta: React.FC<{ spec: Spec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const pulse = 1 + Math.sin(f / 5) * 0.04;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 80 }}>
      <Pop>
        <div
          style={{
            fontFamily: font,
            fontWeight: 900,
            fontSize: 120,
            color: spec.palette.text,
            textAlign: "center",
            letterSpacing: -2,
          }}
        >
          {spec.brand.toUpperCase()}
        </div>
      </Pop>
      <Pop delay={6}>
        <div
          style={{
            fontFamily: font,
            fontWeight: 700,
            fontSize: 64,
            color: spec.palette.text,
            textAlign: "center",
            marginTop: 30,
            opacity: 0.92,
          }}
        >
          {highlight(spec.cta, spec.palette.accent)}
        </div>
      </Pop>
      <Pop delay={14}>
        <div
          style={{
            marginTop: 70,
            padding: "28px 44px",
            borderRadius: 28,
            background: spec.palette.accent,
            color: spec.palette.bg1,
            fontFamily: font,
            fontWeight: 900,
            fontSize: 52,
            whiteSpace: "nowrap",
            transform: `scale(${pulse})`,
            boxShadow: `0 0 60px ${spec.palette.accent}`,
          }}
        >
          {spec.url}
        </div>
      </Pop>
    </AbsoluteFill>
  );
};

const UrlBar: React.FC<{ spec: Spec; total: number }> = ({ spec, total }) => {
  const f = useCurrentFrame();
  const progress = interpolate(f, [0, total], [0, 1], { easing: Easing.linear });
  const showUrl = f < total - CTA_FRAMES;
  return (
    <>
      {/* progress bar keeps viewers watching to the end */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          height: 12,
          width: `${progress * 100}%`,
          background: spec.palette.accent,
        }}
      />
      {/* persistent link, kept above TikTok/Reels caption safe zone */}
      {showUrl ? (
        <div
          style={{
            position: "absolute",
            bottom: 430,
            width: "100%",
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              padding: "14px 30px",
              borderRadius: 999,
              background: "rgba(0,0,0,.45)",
              border: `3px solid ${spec.palette.accent}`,
              color: spec.palette.text,
              fontFamily: font,
              fontWeight: 800,
              fontSize: 40,
            }}
          >
            🛒 {spec.url}
          </div>
        </div>
      ) : null}
    </>
  );
};

export const Short: React.FC<{ spec: Spec }> = ({ spec }) => {
  const total = durationFor(spec);
  return (
    <AbsoluteFill style={{ background: spec.palette.bg1 }}>
      <Background p={spec.palette} />
      <Sequence durationInFrames={HOOK_FRAMES}>
        <Hook spec={spec} />
      </Sequence>
      {spec.beats.map((b, i) => (
        <Sequence key={i} from={HOOK_FRAMES + i * BEAT_FRAMES} durationInFrames={BEAT_FRAMES}>
          <Beat text={b} index={i} total={spec.beats.length} spec={spec} />
        </Sequence>
      ))}
      <Sequence from={HOOK_FRAMES + spec.beats.length * BEAT_FRAMES}>
        <Cta spec={spec} />
      </Sequence>
      <UrlBar spec={spec} total={total} />
    </AbsoluteFill>
  );
};
