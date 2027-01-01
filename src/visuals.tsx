import { interpolate, spring, useCurrentFrame, Easing } from "remotion";
import { C, F, FPS, card } from "./theme";
import { Mascot } from "./Mascot";
import { own } from "./own";
import { scenes } from "./scenes";
import type { VisualProps } from "./types";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const usePop = (delay: number) => spring({ frame: useCurrentFrame() - delay, fps: FPS, config: { damping: 13, stiffness: 170 } });

/** Editor window whose timeline fills up while the mascot talks. */
const Hook: React.FC<VisualProps> = ({ accent, mouth }) => {
  const f = useCurrentFrame();
  const code = '<Reel voice="local" />';
  const clips = [[0, 30, accent], [31, 22, C.second], [54, 27, C.third], [82, 18, accent]] as const;
  const pop = usePop(0);
  return (
    <>
      <div style={{ position: "absolute", left: 330, top: 580, transform: `scale(${0.6 + pop * 0.4})` }}><Mascot mouth={mouth} accent={accent} look={Math.sin(f / 14)} /></div>
      <div style={{ ...card(), position: "absolute", left: 90, right: 90, top: 1030, height: 410, transform: `translateY(${(1 - pop) * 200}px)`, padding: 34 }}>
        <div style={{ display: "flex", gap: 14 }}>{[C.bad, C.third, accent].map((c) => <div key={c} style={{ width: 20, height: 20, borderRadius: 10, background: c }} />)}</div>
        <div style={{ fontFamily: F.mono, fontSize: 48, color: C.text, marginTop: 34, whiteSpace: "pre" }}>
          <span style={{ color: accent }}>{"> "}</span>{code.slice(0, Math.floor(f / 1.3))}<span style={{ opacity: f % 16 < 8 ? 1 : 0, color: accent }}>▌</span>
        </div>
        <div style={{ position: "relative", height: 116, marginTop: 44, background: C.bg, borderRadius: 18, overflow: "hidden" }}>
          {clips.map(([x, w, c], i) => {
            const p = interpolate(f, [8 + i * 6, 17 + i * 6], [0, 1], { ...clamp, easing: Easing.out(Easing.back(1.6)) });
            return <div key={i} style={{ position: "absolute", left: `${x}%`, width: `${w}%`, top: 14 - (1 - p) * 130, height: 88, borderRadius: 12, background: c, opacity: 0.9 }} />;
          })}
          <div style={{ position: "absolute", left: `${interpolate(f, [0, 60], [0, 96], clamp)}%`, width: 6, height: "100%", background: C.text }} />
        </div>
      </div>
    </>
  );
};

/** A big number that counts from data.from to data.to and lands with a bump. */
const Counter: React.FC<VisualProps> = ({ accent, mouth, frames, lang, cues, data }) => {
  const f = useCurrentFrame();
  const from = Number(data.from ?? 99), to = Number(data.to ?? 0);
  const land = Math.max(4, cues[0] ?? Math.round(Math.min(frames * 0.62, 38))); // a keyword in the first frames must not break the count
  const n = Math.round(interpolate(f, [3, land], [from, to], { ...clamp, easing: Easing.out(Easing.cubic) }));
  const hit = spring({ frame: f - land, fps: FPS, config: { damping: 9, stiffness: 220 } });
  const done = f >= land;
  const unit = String(data.unit ?? "€"), chars = `${Math.max(from, to)}${unit}`.length, size = Math.min(unit.length > 1 ? 310 : 430, 1180 / chars);
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 640, textAlign: "center", fontFamily: F.sans, fontWeight: 800, fontSize: size, letterSpacing: -size * 0.053, whiteSpace: "nowrap", lineHeight: unit.length > 1 ? 1.35 : 1, color: done ? accent : C.text, transform: `scale(${done ? 0.86 + hit * 0.22 : 0.86})`, textShadow: done ? `0 0 120px ${accent}88` : "none", fontVariantNumeric: "tabular-nums" }}>
        {lang === "en" && !data.after ? `${unit}${n}` : `${n} ${unit}`}
      </div>
      {done && [...Array(18)].map((_, i) => {
        const a = (i / 18) * Math.PI * 2, d = (1 - Math.exp(-(f - land) / 7)) * (330 + (i % 3) * 90);
        return <div key={i} style={{ position: "absolute", left: 540 + Math.cos(a) * d * 1.15, top: 860 + Math.sin(a) * d, width: 16, height: 16, borderRadius: i % 2 ? 8 : 3, background: i % 3 ? accent : C.text, opacity: Math.max(0, 1 - (f - land) / 22) }} />;
      })}
      <div style={{ position: "absolute", left: 390, top: 1160 }}><Mascot mouth={mouth} accent={accent} size={300} /></div>
    </>
  );
};

/** Voice waveform leaves the computer; the cloud gets crossed out. */
const Local: React.FC<VisualProps> = ({ accent, mouth, mouthAll, from, frames, data }) => {
  const f = useCurrentFrame();
  const pop = usePop(0), cloud = usePop(8);
  const cut = interpolate(f, [frames * 0.62, frames * 0.62 + 7], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <>
      <svg width="420" height="280" viewBox="0 0 210 140" style={{ position: "absolute", left: 330, top: 555, opacity: cloud * (1 - cut * 0.45), transform: `scale(${cloud}) rotate(${cut * -4}deg)` }}>
        <path d="M55 115a32 32 0 0 1-2-64 45 45 0 0 1 86-9 36 36 0 0 1 16 73z" fill={C.card} stroke={C.dim} strokeWidth="5" />
        <path d="M30 125L185 20" stroke={C.bad} strokeWidth="13" strokeLinecap="round" strokeDasharray="190" strokeDashoffset={190 * (1 - cut)} />
      </svg>
      <div style={{ ...card(), position: "absolute", left: 90, right: 90, top: 900, height: 540, transform: `scale(${pop})`, padding: 44, borderColor: accent, boxShadow: `0 0 ${60 + mouth * 90}px ${accent}44` }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: F.mono, fontSize: 40, color: C.dim }}>
          <span>{String(data.label ?? "localhost")}</span><span style={{ color: accent }}>● CPU</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, height: 210, marginTop: 20 }}>
          {[...Array(33)].map((_, i) => {
            const v = mouthAll[from + f - Math.abs(i - 16)] ?? 0;
            return <div key={i} style={{ flex: 1, height: 14 + v * 190 * (1 - Math.abs(i - 16) / 24), borderRadius: 10, background: Math.abs(i - 16) < 6 ? accent : `${accent}88` }} />;
          })}
        </div>
        <div style={{ position: "absolute", left: 345, bottom: -50 }}><Mascot mouth={mouth} accent={accent} size={210} /></div>
      </div>
    </>
  );
};

export const visuals: Record<string, React.FC<VisualProps>> = { hook: Hook, counter: Counter, local: Local, ...scenes, ...own };
