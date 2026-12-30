import { Easing, interpolate, spring, useCurrentFrame } from "remotion";
import { Mascot } from "./Mascot";
import { C, F, FPS, card } from "./theme";
import type { VisualProps } from "./types";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const pop = (f: number, at: number, damping = 13) => (f < at ? 0 : spring({ frame: f - at, fps: FPS, config: { damping, stiffness: 170 } }));
/** Frame of the n-th keyword, or a share of the scene when the script has fewer keywords. */
export const cue = (p: VisualProps, n: number, share: number) => p.cues[n] ?? Math.round(p.frames * share);
/** Stable pseudo random number, so every render looks the same. */
export const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

const Wave: React.FC<{ seed: number; color: string; progress?: number; height?: number; bars?: number }> = ({ seed, color, progress = 1, height = 110, bars = 34 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 7, height, flex: 1 }}>
    {[...Array(bars)].map((_, i) => (
      <div key={i} style={{ flex: 1, borderRadius: 6, background: color, opacity: i / bars < progress ? 1 : 0.22, height: `${14 + 86 * rnd(seed * 50 + i) * Math.sin(((i + 1) / (bars + 1)) * Math.PI)}%` }} />
    ))}
  </div>
);

export const Check: React.FC<{ size: number; p: number; color: string }> = ({ size, p, color }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ transform: `scale(${p})` }}>
    <circle cx="50" cy="50" r="48" fill={color} /><path d="M27 52l16 16 31-34" fill="none" stroke={C.bg} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** An editor whose clips get cut and moved without anybody at the mouse. */
const Timeline: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, strike = pop(f, cue(p, 0, 0.35), 11);
  const head = interpolate(f, [0, p.frames], [6, 94]);
  const tracks = [[accent, [0, 26, 50, 72]], [C.second, [4, 34, 63]], [C.third, [0, 18, 44, 80]]] as const;
  return (
    <>
      <div style={{ ...card(), position: "absolute", left: 70, right: 70, top: 560, height: 890, overflow: "hidden" }}>
        <div style={{ height: 440, paddingTop: 40, boxSizing: "border-box", background: `radial-gradient(circle at 50% 60%, ${accent}33, ${C.bg} 70%)`, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <Mascot mouth={p.mouth} accent={accent} size={310} look={Math.sin(f / 10)} />
        </div>
        <div style={{ position: "relative", padding: "30px 34px" }}>
          {tracks.map(([color, starts], r) => (
            <div key={r} style={{ position: "relative", height: 108, marginBottom: 16, background: C.bg, borderRadius: 16 }}>
              {starts.map((x, i) => {
                const end = starts[i + 1] ?? 100, cut = pop(f, 4 + i * 7 + r * 4);
                return <div key={i} style={{ position: "absolute", left: `${x + 0.8 * cut}%`, width: `${end - x - 1.6 * cut}%`, top: 10 - Math.sin(cut * Math.PI) * 16, height: 88, borderRadius: 12, background: color, opacity: 0.92 }} />;
              })}
            </div>
          ))}
          <div style={{ position: "absolute", left: `${head}%`, top: 14, bottom: 30, width: 7, borderRadius: 4, background: C.text }} />
        </div>
      </div>
      <svg width="250" height="250" viewBox="0 0 100 100" style={{ position: "absolute", right: 40, top: 905, transform: `scale(${strike}) rotate(${(1 - strike) * 30 - 6}deg)`, overflow: "visible" }}>
        <circle cx="50" cy="50" r="48" fill={C.bg} stroke={C.bad} strokeWidth="7" />
        <circle cx="50" cy="35" r="13" fill={C.text} /><path d="M25 76a25 23 0 0 1 50 0z" fill={C.text} />
        <path d="M17 17l66 66" stroke={C.bad} strokeWidth="8" strokeLinecap="round" />
      </svg>
    </>
  );
};

/** A speaker in the spotlight who dissolves; the microphone keeps moving. */
const Voiceless: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, gone = cue(p, 0, 0.45);
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < 22; y++) for (let x = 0; x < 20; x++) {
    const px = (x - 9.5) / 10, py = y / 22;
    const inside = Math.hypot(px / 0.46, (py - 0.24) / 0.24) < 1 || (py > 0.55 && Math.abs(px / 0.97) ** 3.2 + Math.abs((py - 1.05) / 0.5) ** 3.2 < 1);
    if (!inside) continue;
    const d = Math.max(0, f - gone - (1 - py) * 7 - rnd(x * 31 + y) * 7), k = Math.min(1, d / 16);
    cells.push(<rect key={`${x}-${y}`} x={x * 30 + (rnd(x + y * 9) - 0.3) * 240 * k} y={y * 30 - 230 * k * k} width={27} height={27} rx={5} fill={y % 5 ? accent : `${accent}cc`} opacity={1 - k} />);
  }
  return (
    <>
      <div style={{ position: "absolute", left: 140, top: 520, width: 800, height: 940, background: `linear-gradient(${accent}30, transparent)`, clipPath: "polygon(38% 0, 62% 0, 100% 100%, 0 100%)" }} />
      <svg width="600" height="660" style={{ position: "absolute", left: 240, top: 640, overflow: "visible" }}>{cells}</svg>
      <svg width="260" height="640" viewBox="0 0 130 320" style={{ position: "absolute", left: 410, top: 840, overflow: "visible" }}>
        <path d="M65 128V292M20 296h90" stroke={C.dim} strokeWidth="9" strokeLinecap="round" />
        <path d="M25 70a40 46 0 0 0 80 0" fill="none" stroke={C.dim} strokeWidth="8" strokeLinecap="round" />
        <rect x="38" y="0" width="54" height="104" rx="27" fill={C.text} stroke={C.bg} strokeWidth="5" />
        {[0, 1, 2].map((i) => <path key={i} d={`M50 ${28 + i * 17}h30`} stroke={C.bg} strokeWidth="5" strokeLinecap="round" />)}
        {[0, 1, 2].map((i) => <g key={i} opacity={p.mouth * (1 - i * 0.27)} stroke={accent} strokeWidth="8" strokeLinecap="round" fill="none"><path d={`M${14 - i * 20} ${22 - i * 7}q-14 ${30 + i * 7} 0 ${60 + i * 14}`} /><path d={`M${116 + i * 20} ${22 - i * 7}q14 ${30 + i * 7} 0 ${60 + i * 14}`} /></g>)}
      </svg>
    </>
  );
};

/** Three things get made, each on its spoken keyword. */
const Build: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, items = (p.data.items as string[]) ?? ["1", "2", "3"], colors = [accent, C.second, C.third];
  return (
    <>
      {items.map((label, i) => {
        const at = cue(p, i, 0.2 + i * 0.27) - 5, s = pop(f, at), t = Math.max(0, f - at), c = colors[i];
        return (
          <div key={i} style={{ position: "absolute", left: 70, right: 70, top: 560 + i * 300, height: 270, borderRadius: 32, border: `4px dashed ${C.dim}99` }}>
            <div style={{ ...card(), position: "absolute", inset: -3, borderColor: c, transform: `scale(${s}) rotate(${(1 - s) * (i % 2 ? 8 : -8)}deg)`, display: "flex", alignItems: "center", gap: 44, padding: "0 44px" }}>
              <div style={{ width: 350, height: 190, borderRadius: 22, background: C.bg, position: "relative", overflow: "hidden", display: "flex", alignItems: "center", padding: "0 24px", boxSizing: "border-box" }}>
                {p.data.icons !== true && <div style={{ width: "100%", textAlign: "center", fontFamily: F.sans, fontWeight: 800, fontSize: 150, lineHeight: 1, color: c }}>{i + 1}</div>}
                {p.data.icons === true && i === 0 && <div style={{ width: "100%" }}>{[100, 78, 92, 55].map((w, k) => <div key={k} style={{ height: 16, borderRadius: 8, margin: "17px 0", background: k ? C.dim : c, width: `${interpolate(t, [4 + k * 5, 12 + k * 5], [0, w], clamp)}%` }} />)}</div>}
                {p.data.icons === true && i === 1 && [0, 1, 2].map((k) => { const h = Math.abs(Math.sin((t + k * 6) / 7)); return <div key={k} style={{ position: "absolute", left: 40 + k * 98, bottom: 20 + h * 78, width: 72, height: 72, borderRadius: k === 1 ? 40 : 16, background: k === 1 ? C.text : c, transform: `rotate(${k === 1 ? 0 : t * 4}deg)` }} />; })}
                {p.data.icons === true && i === 2 && <Wave seed={4} color={c} progress={t / 26} height={140} bars={20} />}
              </div>
              <div style={{ fontFamily: F.sans, fontWeight: 800, fontSize: 68, letterSpacing: -2, color: C.text, flex: 1 }}>{label}</div>
              <Check size={76} p={pop(f, at + 15)} color={c} />
            </div>
          </div>
        );
      })}
    </>
  );
};

/** An ordinary desktop computer with a spinning fan and a busy processor. */
const Pc: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, s = pop(f, 0), hit = pop(f, cue(p, 0, 0.6), 9), load = 0.55 + 0.45 * Math.abs(Math.sin(f / 5));
  const fan = (x: number, y: number, r: number, v: number) => (
    <g transform={`translate(${x} ${y})`}><circle r={r} fill={C.bg} stroke={C.line} strokeWidth="6" />
      <g transform={`rotate(${f * v})`}>{[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a})`} d={`M0 0Q${r * 0.55} ${-r * 0.5} ${r * 0.12} ${-r * 0.88}Q${-r * 0.2} ${-r * 0.45} 0 0`} fill={accent} opacity=".75" />)}</g><circle r={r * 0.2} fill={C.text} /></g>
  );
  return (
    <>
      <svg width="700" height="900" viewBox="0 0 700 900" style={{ position: "absolute", left: 60, top: 550, overflow: "visible", transform: `scale(${0.8 + s * 0.2 + Math.sin(hit * Math.PI) * 0.04})`, transformOrigin: "50% 100%" }}>
        <rect x="90" y="870" width="90" height="30" rx="8" fill={C.line} /><rect x="520" y="870" width="90" height="30" rx="8" fill={C.line} />
        <rect x="20" y="10" width="660" height="865" rx="40" fill={C.card} stroke={hit > 0.1 ? accent : C.line} strokeWidth="8" />
        <rect x="62" y="52" width="576" height="640" rx="22" fill={C.bg} stroke={C.line} strokeWidth="4" />
        {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M350 ${200 + i * 22}H${500 + i * 18}V${460 + i * 12}`} fill="none" stroke={accent} strokeWidth="5" opacity=".5" strokeDasharray="26 22" strokeDashoffset={-f * 5} />)}
        <rect x="190" y="130" width="230" height="230" rx="24" fill={C.card} stroke={accent} strokeWidth="6" /><rect x="225" y="165" width="160" height="160" rx="14" fill={accent} opacity={load} />
        <text x="305" y="263" textAnchor="middle" fontFamily={F.sans} fontWeight="800" fontSize="54" fill={C.bg}>CPU</text>
        {[0, 1].map((i) => <rect key={i} x={475 + i * 46} y="110" width="28" height="265" rx="8" fill={i ? C.second : C.third} opacity=".85" />)}
        {fan(180, 545, 95, 13)}{fan(400, 545, 95, 15)}
        <circle cx="105" cy="783" r="27" fill="none" stroke={accent} strokeWidth="9" /><path d="M105 748v30" stroke={accent} strokeWidth="9" strokeLinecap="round" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <rect key={i} x={360 + i * 34} y="752" width="18" height="62" rx="9" fill={C.line} />)}
      </svg>
      <div style={{ position: "absolute", right: 40, top: 1160 }}><Mascot mouth={p.mouth} accent={accent} size={310} look={-1} /></div>
    </>
  );
};

/** One sentence is typed and sent. */
const Prompt: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, text = String(p.data.text ?? ""), s = pop(f, 0);
  const from = Math.round(p.frames * 0.32), end = Math.round(p.frames * 0.82);
  const n = Math.floor(interpolate(f, [from, end], [0, text.length], clamp)), press = pop(f, end + 2, 9);
  return (
    <>
      <div style={{ position: "absolute", left: 340, top: 560 - press * 10 }}><Mascot mouth={p.mouth} accent={accent} size={400} look={interpolate(f, [from, end], [-1, 1], clamp)} /></div>
      <div style={{ ...card(), position: "absolute", left: 70, right: 70, top: 1010, height: 420, padding: 50, boxSizing: "border-box", borderColor: accent, boxShadow: `0 0 ${50 + press * 90}px ${accent}44`, transform: `translateY(${(1 - s) * 160}px)` }}>
        <div style={{ fontFamily: F.mono, fontSize: 60, lineHeight: 1.35, color: C.text }}><span style={{ color: accent }}>{"> "}</span>{text.slice(0, n)}<span style={{ color: accent, opacity: n < text.length && f % 16 > 8 && f < from ? 0 : 1 }}>▌</span></div>
        <svg width="112" height="112" viewBox="0 0 100 100" style={{ position: "absolute", right: 40, bottom: 36, transform: `scale(${1 + Math.sin(press * Math.PI) * 0.25})` }}>
          <circle cx="50" cy="50" r="48" fill={n === text.length ? accent : C.line} /><path d="M50 74V28M30 47l20-20 20 20" fill="none" stroke={C.bg} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </>
  );
};

const TakeCard: React.FC<{ i: number; label: string; accent: string; progress: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ i, label, accent, progress, style, children }) => (
  <div style={{ ...card(), position: "absolute", left: 70, right: 70, height: 190, display: "flex", alignItems: "center", gap: 36, padding: "0 40px", ...style }}>
    <div style={{ fontFamily: F.sans, fontWeight: 800, fontSize: 48, letterSpacing: -1, color: C.text, width: 235 }}>{label} {i + 1}</div>
    <Wave seed={i + 1} color={accent} progress={progress} />{children}
  </div>
);

/** The same line is recorded three times. */
const Takes: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), at = cue(p, 1, 0.55) - 4;
  return (
    <>
      <div style={{ position: "absolute", left: 365, top: 530 }}><Mascot mouth={p.mouth} accent={p.accent} size={350} /></div>
      {[0, 1, 2].map((i) => { const start = [2, at, at + 8][i], s = pop(f, start); return <TakeCard key={i} i={i} label={String(p.data.label ?? "Take")} accent={[p.accent, C.second, C.third][i]} progress={(f - start) / 24} style={{ top: 890 + i * 210, opacity: Math.min(1, s * 2), transform: `translateY(${(1 - s) * -170}px)` }} />; })}
    </>
  );
};

/** A second machine with headphones checks the takes and keeps one. */
const Judge: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, at = cue(p, 1, 0.65), s = pop(f, at, 11), done = f >= at, best = 1;
  const scan = Math.min(2, Math.floor((f / Math.max(1, at)) * 3));
  return (
    <>
      <div style={{ position: "absolute", left: 365, top: 540 }}>
        <Mascot mouth={0} accent={C.second} size={350} look={done ? 0 : Math.sin(f / 6)} />
        <svg width="350" height="350" viewBox="0 0 280 280" style={{ position: "absolute", left: 0, top: Math.sin(f / 9) * 5, overflow: "visible" }}>
          <path d="M6 150C-6-26 286-26 274 150" fill="none" stroke={C.text} strokeWidth="15" strokeLinecap="round" /><rect x="-14" y="122" width="40" height="82" rx="18" fill={C.text} /><rect x="254" y="122" width="40" height="82" rx="18" fill={C.text} />
        </svg>
      </div>
      {[0, 1, 2].map((i) => { const active = !done && scan === i, win = done && i === best; return (
        <TakeCard key={i} i={i} label={String(p.data.label ?? "Take")} accent={win || active ? accent : C.dim} progress={active ? ((f / at) * 3) % 1 : win ? 1 : 0.999}
          style={{ top: 890 + i * 210, borderColor: win || active ? accent : C.line, opacity: done && !win ? 0.3 : 1, transform: `scale(${win ? 1 + 0.045 * s : done ? 0.94 : 1})`, boxShadow: win ? `0 0 90px ${accent}66` : card().boxShadow, zIndex: win ? 2 : 1 }}>
          {win && <Check size={92} p={s} color={accent} />}
        </TakeCard>); })}
    </>
  );
};

/** A ball jumps from word to word. */
const Karaoke: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, words = (p.data.words as string[]) ?? ["1", "2", "3"], at = words.map((_, i) => cue(p, i, 0.45 + i * 0.13));
  const y = (i: number) => 720 + i * 235;
  const k = at.filter((a) => f >= a).length - 1;
  const from = k < 0 ? 0 : at[k], next = at[k + 1];
  const t = next === undefined ? 0 : interpolate(f, [Math.max(from, next - 10), next], [0, 1], clamp);
  const ballY = (k < 0 ? y(0) - 190 : y(k)) + ((next === undefined ? 0 : y(k + 1)) - (k < 0 ? y(0) - 190 : y(k))) * (next === undefined ? 0 : t) + 85;
  return (
    <>
      {words.map((w, i) => { const s = pop(f, at[i], 9), on = f >= at[i]; return (
        <div key={i} style={{ position: "absolute", left: 290, right: 90, top: y(i), height: 200, borderRadius: 36, background: on ? accent : C.card, border: `3px solid ${on ? accent : C.line}`, color: on ? C.bg : C.dim, fontFamily: F.sans, fontWeight: 800, fontSize: 118, letterSpacing: -4, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${1 + Math.sin(Math.min(1, s) * Math.PI) * 0.09})`, boxShadow: on ? `0 0 70px ${accent}55` : "none" }}>{w}</div>); })}
      <div style={{ position: "absolute", left: 80 + Math.sin(t * Math.PI) * -36, top: ballY - 75 }}><Mascot mouth={p.mouth} accent={accent} size={180} look={1} /></div>
    </>
  );
};

/** A dial runs to data.minutes. */
const Clock: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), max = Number(p.data.minutes ?? 20), land = cue(p, 1, 0.75), start = Math.round(land * 0.4);
  const v = interpolate(f, [start, land], [0, max], { ...clamp, easing: Easing.inOut(Easing.cubic) }), hit = pop(f, land, 9), R = 360, len = 2 * Math.PI * R, shake = f < 14 ? Math.sin(f * 2) * (14 - f) * 0.7 : 0;
  return (
    <svg width="940" height="940" viewBox="-470 -470 940 940" style={{ position: "absolute", left: 70, top: 540, overflow: "visible", transform: `rotate(${shake}deg) scale(${1 + Math.sin(Math.min(1, hit) * Math.PI) * 0.05})` }}>
      <circle r="430" fill={C.card} stroke={C.line} strokeWidth="6" /><circle r={R} fill="none" stroke={C.bg} strokeWidth="58" />
      <circle r={R} fill="none" stroke={C.third} strokeWidth="58" strokeLinecap="round" strokeDasharray={`${(v / 60) * len} ${len}`} transform="rotate(-90)" opacity={v > 0.2 ? 1 : 0} />
      {[...Array(12)].map((_, i) => <rect key={i} x="-5" y="-312" width="10" height={i % 3 ? 24 : 44} rx="5" fill={C.dim} transform={`rotate(${i * 30})`} />)}
      <g transform={`rotate(${v * 6})`}><path d="M0-205V-268" stroke={C.text} strokeWidth="16" strokeLinecap="round" /></g>
      <text y="48" textAnchor="middle" fontFamily={F.sans} fontWeight="800" fontSize="230" letterSpacing="-10" fill={C.text}>{Math.round(v)}</text>
      <text y="128" textAnchor="middle" fontFamily={F.sans} fontWeight="500" fontSize="54" fill={C.dim}>{String(p.data.unit ?? "min")}</text>
    </svg>
  );
};

/** The viewer rates the result: a pointer fills five stars. */
const Human: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, last = cue(p, p.cues.length - 1, 0.85), first = Math.round(last * 0.35);
  const n = interpolate(f, [first, last], [0, 5], clamp), x = 150 + Math.max(0.2, n) * 160 - 40, hit = pop(f, last, 9);
  return (
    <>
      <div style={{ ...card(), position: "absolute", left: 70, right: 70, top: 580, height: 440, display: "flex", alignItems: "center", gap: 40, padding: "0 50px", boxSizing: "border-box" }}>
        <Mascot mouth={p.mouth} accent={accent} size={300} look={0.6} />
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 7, height: 230 }}>{[...Array(19)].map((_, i) => <div key={i} style={{ flex: 1, borderRadius: 8, background: accent, height: 14 + 210 * (p.mouthAll[p.from + f - i] ?? 0) }} />)}</div>
      </div>
      {[0, 1, 2, 3, 4].map((i) => { const on = n >= i + 0.6, s = pop(f, Math.round(first + ((i + 0.6) / 5) * (last - first)), 9); return (
        <svg key={i} width="164" height="164" viewBox="0 0 100 100" style={{ position: "absolute", left: 90 + i * 184, top: 1110, transform: `scale(${1 + Math.sin(Math.min(1, s) * Math.PI) * 0.22 + (hit > 0 ? Math.sin(Math.min(1, hit) * Math.PI) * 0.1 : 0)})` }}>
          <path d="M50 6l13 29 32 3-24 21 7 31-28-16-28 16 7-31L5 38l32-3z" fill={on ? C.third : C.card} stroke={on ? C.third : C.line} strokeWidth="5" strokeLinejoin="round" /></svg>); })}
      <svg width="120" height="140" viewBox="0 0 60 70" style={{ position: "absolute", left: 90 + (x - 110) * 1.12, top: 1235 - Math.sin(hit * Math.PI) * 14 }}><path d="M6 4v50l13-12 9 21 11-5-9-20h18z" fill={C.text} stroke={C.bg} strokeWidth="4" strokeLinejoin="round" /></svg>
    </>
  );
};

const GITHUB = "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z";

/** The GitHub mark and the address of the repository. */
const Github: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, s = pop(f, 0), hit = pop(f, cue(p, 2, 0.7), 9), [owner, repo] = String(p.data.repo ?? "/").split("/");
  return (
    <>
      <div style={{ position: "absolute", left: 340, top: 570, width: 400, height: 400, borderRadius: 200, boxShadow: `0 0 ${70 + hit * 110}px ${accent}${hit > 0.1 ? "88" : "33"}`, transform: `scale(${0.7 + s * 0.3 + Math.sin(Math.min(1, hit) * Math.PI) * 0.1}) rotate(${(1 - s) * -25}deg)` }}>
        <svg width="400" height="400" viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.9" fill={C.bg} /><path d={GITHUB} fill={C.text} /></svg>
      </div>
      <div style={{ ...card(), position: "absolute", left: 50, right: 50, top: 1060, height: 270, borderColor: accent, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", fontFamily: F.mono, transform: `translateY(${(1 - pop(f, 5)) * 140}px)` }}>
        <div style={{ fontSize: 48, color: C.dim }}>github.com/{owner}/</div>
        <div style={{ fontSize: 76, letterSpacing: -2, color: accent, marginTop: 12 }}>{repo}</div>
      </div>
      <div style={{ position: "absolute", left: 60, top: 800 }}><Mascot mouth={p.mouth} accent={accent} size={260} look={1} /></div>
    </>
  );
};

/** The command moves from the caption into Claude, then everything installs itself. */
const Install: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, d = p.data, command = String(d.command ?? ""), steps = (d.steps as string[]) ?? [];
  const paste = cue(p, 1, 0.5), copy = Math.round((cue(p, 0, 0.2) + paste) / 2) + 2, done = cue(p, 2, 0.75);
  const fly = interpolate(f, [copy + 6, paste + 3], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) }), landed = f >= paste + 3, press = pop(f, copy, 9);
  const box: React.CSSProperties = { fontFamily: F.mono, fontSize: 38, lineHeight: 1.4, color: C.text, overflowWrap: "anywhere" };
  return (
    <>
      <div style={{ ...card(), position: "absolute", left: 70, right: 70, top: 540, height: 370, padding: "32px 44px", boxSizing: "border-box", opacity: landed ? 0.45 : 1, transform: `scale(${0.85 + pop(f, 0) * 0.15})` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontFamily: F.sans, fontWeight: 800, fontSize: 44, color: C.dim, marginBottom: 26 }}>
          {String(d.title ?? "")}
          <span style={{ background: f >= copy ? accent : C.line, color: f >= copy ? C.bg : C.text, borderRadius: 18, padding: "10px 26px", fontSize: 36, transform: `scale(${1 + Math.sin(Math.min(1, press) * Math.PI) * 0.15})` }}>{String(f >= copy ? d.copied : d.copy)}</span>
        </div>
        <div style={box}>{command}</div>
      </div>
      <div style={{ ...card(), position: "absolute", left: 70, right: 70, top: 950, height: 520, padding: "32px 44px", boxSizing: "border-box", borderColor: landed ? accent : C.line, boxShadow: landed ? `0 0 80px ${accent}44` : card().boxShadow }}>
        <div style={{ fontFamily: F.sans, fontWeight: 800, fontSize: 44, color: accent, marginBottom: 22 }}>Claude</div>
        <div style={{ ...box, opacity: landed ? 1 : 0 }}><span style={{ color: accent }}>{"> "}</span>{command}</div>
        <div style={{ position: "absolute", left: 44, right: 44, bottom: 40, display: "flex", gap: 24 }}>
          {steps.map((label, i) => { const from = paste + 10 + i * 6, at = done + i * 5, q = interpolate(f, [from, at], [0, 1], clamp); return (
            <div key={i} style={{ flex: 1, height: 130, borderRadius: 24, background: C.bg, overflow: "hidden", position: "relative", opacity: f >= from ? 1 : 0.35 }}>
              <div style={{ position: "absolute", inset: 0, width: `${q * 100}%`, background: accent, opacity: 0.25 + 0.75 * Math.min(1, pop(f, at)) }} />
              <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F.sans, fontWeight: 800, fontSize: 40, letterSpacing: -1, color: f >= at ? C.bg : C.text }}>{label}</div>
            </div>); })}
        </div>
      </div>
      <div style={{ ...card(), ...box, position: "absolute", left: 100, right: 100, padding: "24px 34px", borderColor: accent, top: 640 + fly * 420, opacity: f >= copy + 4 && !landed ? 0.95 : 0, transform: `rotate(${Math.sin(fly * Math.PI) * -4}deg) scale(0.94)` }}>{command}</div>
      <div style={{ position: "absolute", right: 80, top: 850 }}><Mascot mouth={p.mouth} accent={accent} size={190} look={-1} /></div>
    </>
  );
};

/** Claude installs the skill: the steps tick off one after the other. */
const Setup: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, steps = (p.data.steps as string[]) ?? [], start = 6, end = Math.max(start + 20, p.frames - 14);
  return (
    <>
      <div style={{ position: "absolute", left: 400, top: 600 }}><Mascot mouth={p.mouth} accent={accent} size={280} /></div>
      <div style={{ ...card(), position: "absolute", left: 70, right: 70, top: 900, height: 560, padding: "38px 48px", boxSizing: "border-box", borderColor: accent, transform: `scale(${0.88 + pop(f, 0) * 0.12})` }}>
        <div style={{ fontFamily: F.mono, fontSize: 37, lineHeight: 1.35, color: C.dim, marginBottom: 26 }}><span style={{ color: accent }}>{"> "}</span>{String(p.data.command ?? "")}</div>
        {steps.map((label, i) => {
          const a = start + (i / steps.length) * (end - start), b = start + ((i + 1) / steps.length) * (end - start), q = interpolate(f, [a, b], [0, 1], clamp);
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 28, height: 112, opacity: f >= a ? 1 : 0.35 }}>
              <div style={{ width: 64, height: 64, borderRadius: 32, border: `6px solid ${C.line}`, boxSizing: "border-box", position: "relative" }}><div style={{ position: "absolute", left: -8, top: -8 }}><Check size={68} p={pop(f, Math.round(b))} color={accent} /></div></div>
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: F.sans, fontWeight: 800, fontSize: 48, letterSpacing: -1, color: C.text }}>{label}</div>
                <div style={{ height: 10, borderRadius: 5, background: C.line, marginTop: 8 }}><div style={{ height: 10, borderRadius: 5, width: `${q * 100}%`, background: accent }} /></div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
};

/** One question about the look, with the possible answers. */
const Ask: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, options = (p.data.options as string[]) ?? [], at = Math.round(p.frames * 0.3), hit = cue(p, 0, 0.7);
  const icon = (i: number) => [
    <g key="0">{[accent, C.second, C.third].map((c, k) => <circle key={k} cx={26 + k * 24} cy="50" r="22" fill={c} stroke={C.card} strokeWidth="4" />)}</g>,
    <g key="1"><circle cx="50" cy="50" r="34" fill={C.text} /><path d="M50 16a34 34 0 0 1 0 68z" fill={C.bg} /><circle cx="50" cy="50" r="34" fill="none" stroke={C.text} strokeWidth="6" /></g>,
    <text key="2" x="50" y="74" textAnchor="middle" fontFamily={F.sans} fontWeight="800" fontSize="74" fill={accent}>@</text>,
    <g key="3"><rect x="14" y="38" width="72" height="44" rx="9" fill={accent} /><path d="M12 30l70-16 3 13-70 16z" fill={accent} /><rect x="32" y="50" width="9" height="18" rx="4" fill={C.bg} /><rect x="59" y="50" width="9" height="18" rx="4" fill={C.bg} /></g>][i % 4];
  return (
    <>
      <div style={{ position: "absolute", left: 50, top: 600 }}><Mascot mouth={p.mouth} accent={accent} size={260} look={1} /></div>
      <div style={{ ...card(), position: "absolute", left: 330, right: 60, top: 600, minHeight: 240, borderRadius: "48px 48px 48px 12px", padding: "44px 48px", boxSizing: "border-box", borderColor: accent, fontFamily: F.sans, fontWeight: 800, fontSize: 62, lineHeight: 1.15, letterSpacing: -2, color: C.text, transform: `scale(${pop(f, 0)})`, transformOrigin: "0 100%" }}>{String(p.data.question ?? "")}</div>
      {options.map((label, i) => { const s = pop(f, at + i * 5), glow = pop(f, hit + i * 3, 9); return (
        <div key={i} style={{ ...card(), position: "absolute", left: 70 + (i % 2) * 480, top: 930 + Math.floor(i / 2) * 260, width: 460, height: 236, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, borderColor: glow > 0.2 ? accent : C.line, transform: `scale(${s * (1 + Math.sin(Math.min(1, glow) * Math.PI) * 0.06)})` }}>
          <svg width="104" height="104" viewBox="0 0 100 100">{p.data.icons === true ? icon(i) : <><circle cx="50" cy="50" r="46" fill={[accent, C.second, C.third, C.text][i % 4]} /><text x="50" y="71" textAnchor="middle" fontFamily={F.sans} fontWeight="800" fontSize="58" fill={C.bg}>{"ABCD"[i % 4]}</text></>}</svg>
          <div style={{ fontFamily: F.sans, fontWeight: 800, fontSize: 44, letterSpacing: -1, color: C.text }}>{label}</div>
        </div>); })}
    </>
  );
};

/** Height of the mascot's middle in percent, the new look spreads from there. */
export const CLAP_Y = 50;
/** The mascot grows, its clapperboard shuts, and it spins into the new look. Several of these scenes in a row flow into each other. */
const Clap: React.FC<VisualProps> = (p) => {
  const f = useCurrentFrame(), { accent } = p, at = p.change ?? Math.round(p.frames * 0.6), t = f - at, shut = t >= 0;
  const small = 420, big = 590;
  const grow = interpolate(f, [Math.max(0, at - 16), at - 3], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const calm = interpolate(t, [15, 25], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const size = small + (big - small) * grow * (1 - calm);
  const wide = 4 + p.mouth * 24 + (32 - p.mouth * 24) * grow;
  const open = t < -3 ? wide : t < 0 ? interpolate(t, [-3, 0], [wide, 0], { ...clamp, easing: Easing.in(Easing.quad) }) : t < 16 ? 0 : 4 + p.mouth * 24;
  const turn = interpolate(t, [2, 17], [0, 360], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const hit = shut ? Math.exp(-t / 3) : 0, mid = 1920 * (CLAP_Y / 100), label = String((shut ? p.data.after : p.data.before) ?? ""), s = shut ? pop(f, at + 6, 10) : 1;
  return (
    <>
      {shut && t < 14 && [...Array(14)].map((_, i) => { const a = (i / 14) * Math.PI * 2, r = 330 + t * 26; return <div key={i} style={{ position: "absolute", left: 540 - 9, top: mid - 32, width: 18, height: 64 * (1 - t / 14), borderRadius: 9, background: i % 2 ? accent : C.third, transform: `rotate(${a}rad) translateY(${-r}px)` }} />; })}
      <div style={{ position: "absolute", left: 540 - size / 2, top: mid - size / 2, width: size, height: size, transform: `perspective(1600px) translateY(${hit * 26}px) scale(${1 + hit * 0.05}, ${1 - hit * 0.09}) rotateY(${turn}deg)` }}>
        <Mascot mouth={p.mouth} accent={accent} size={size} open={open} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 1258, display: "flex", justifyContent: "center" }}>
        <span style={{ background: accent, color: C.bg, fontFamily: F.sans, fontWeight: 800, fontSize: 76, letterSpacing: -3, borderRadius: 22, padding: "8px 40px", transform: `scale(${s})` }}>{label}</span>
      </div>
      <div style={{ position: "absolute", left: 210, right: 210, top: 1402, display: "flex", gap: 14 }}>
        {[[accent, 3], [C.second, 2], [C.third, 2.4], [C.text, 1.3]].map(([c, w], i) => <div key={i} style={{ flex: Number(w), height: 60, borderRadius: 16, background: String(c), transform: `translateY(${shut ? -Math.sin(Math.min(1, Math.max(0, (t - i * 2) / 10)) * Math.PI) * 26 : 0}px)` }} />)}
      </div>
    </>
  );
};

export const scenes: Record<string, React.FC<VisualProps>> = { timeline: Timeline, voiceless: Voiceless, build: Build, pc: Pc, prompt: Prompt, takes: Takes, judge: Judge, karaoke: Karaoke, clock: Clock, human: Human, github: Github, install: Install, setup: Setup, ask: Ask, clap: Clap };
