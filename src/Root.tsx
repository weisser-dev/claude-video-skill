import { Easing, AbsoluteFill, Audio, Composition, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "./Captions";
import { CLAP_Y } from "./scenes";
import { C, DEFAULT_THEME, F, FPS, applyTheme, type Theme } from "./theme";
import type { ReelProps, SceneData } from "./types";
import { visuals } from "./visuals";

const Background: React.FC<{ accent: string }> = ({ accent }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${C.line}66 2px, transparent 2px), linear-gradient(90deg, ${C.line}66 2px, transparent 2px)`, backgroundSize: "90px 90px", backgroundPosition: `0 ${f * 0.7}px` }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${50 + Math.sin(f / 50) * 8}% 50%, ${accent}2e, transparent 46%), radial-gradient(circle at 50% 50%, transparent 35%, ${C.bg} 82%)` }} />
    </AbsoluteFill>
  );
};

const Scene: React.FC<{ from: number; frames: number; props: ReelProps; index: number }> = ({ from, frames, props, index }) => {
  const f = useCurrentFrame();
  const scene = props.scenes[index];
  const accent = C.accent;
  const Visual = visuals[scene.visual];
  if (!Visual) throw new Error(`Unknown visual "${scene.visual}"`);
  // Hard cut with a short push-in keeps the pace; the first frame is never empty.
  const zoom = index === 0 || scene.visual === "clap" ? 1 : interpolate(f, [0, 6], [1.07, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
      <Visual accent={accent} mouth={props.mouth[from + f] ?? 0} mouthAll={props.mouth} frames={frames} from={from} lang={props.lang} cues={cuesOf(scene, from)} change={changeOf(scene, from)} data={scene.data ?? {}} />
    </AbsoluteFill>
  );
};

const cuesOf = (scene: SceneData, from: number) => scene.words.filter((w) => w.key).map((w) => Math.max(0, Math.round(w.start * FPS) - from));

/** Frame, counted from the scene start, at which the scene changes the look. */
const changeOf = (scene: SceneData, from: number) => {
  if (!scene.theme) return undefined;
  if (scene.themeAt === "end") return Math.round(scene.words[scene.words.length - 1].end * FPS) - from + 5;
  return cuesOf(scene, from)[scene.themeAt ?? 0] ?? 0;
};

/** Sets the colours for everything below it. React draws one subtree completely before the next, so two looks can share a frame. */
const Look: React.FC<{ theme: Theme; children: React.ReactNode }> = ({ theme, children }) => { applyTheme(theme); return children; };

/** The complete picture of one frame in one look. */
const Picture: React.FC<ReelProps> = (props) => {
  const handle = props.handle ?? C.handle;
  return (
    <AbsoluteFill>
      <Background accent={C.accent} />
      {props.scenes.map((s, i) => {
        const from = Math.round(s.start * FPS), frames = Math.round(s.end * FPS) - from;
        return <Sequence key={i} from={from} durationInFrames={frames}><Scene from={from} frames={frames} props={props} index={i} /></Sequence>;
      })}
      <Captions words={props.scenes.flatMap((s) => s.words)} accent={C.accent} />
      {props.series && <div style={{ position: "absolute", top: 176, width: "100%", display: "flex", justifyContent: "center" }}><span style={{ fontFamily: F.sans, fontWeight: 800, fontSize: 36, letterSpacing: -0.5, color: C.accent, background: C.card, border: `2px solid ${C.accent}66`, borderRadius: 40, padding: "12px 32px" }}>{props.series}</span></div>}
      {handle && <div style={{ position: "absolute", bottom: 390, width: "100%", textAlign: "center", fontFamily: F.sans, fontWeight: 500, fontSize: 32, color: C.dim }}>{handle}</div>}
    </AbsoluteFill>
  );
};

const WIPE = 11;
const Reel: React.FC<ReelProps> = (props) => {
  const f = useCurrentFrame();
  const changes = props.scenes.filter((s) => s.theme).map((s) => {
    const from = Math.round(s.start * FPS);
    return { at: from + (changeOf(s, from) ?? 0), theme: s.theme as Theme, clap: s.visual === "clap" };
  });
  const passed = changes.filter((c) => f >= c.at), now = passed[passed.length - 1];
  const base = { ...DEFAULT_THEME, ...props.theme }, before = passed[passed.length - 2]?.theme ?? base;
  const wiping = now && f < now.at + WIPE;
  const r = wiping ? interpolate(f, [now.at, now.at + WIPE], [0, 130], { easing: Easing.in(Easing.quad) }) : 0;
  return (
    <AbsoluteFill>
      <Look theme={wiping ? before : now?.theme ?? base}><Picture {...props} /></Look>
      {wiping && <AbsoluteFill style={{ clipPath: `circle(${r}% at 50% ${now.clap ? CLAP_Y : 40}%)` }}><Look theme={now.theme}><Picture {...props} /></Look></AbsoluteFill>}
      {changes.filter((c) => c.clap).map((c) => <Sequence key={c.at} from={c.at} durationInFrames={12}><Audio src={staticFile("sfx/clap.wav")} volume={0.8} /></Sequence>)}
      <Audio src={staticFile(props.audio)} />
    </AbsoluteFill>
  );
};

const empty: ReelProps = { id: "", lang: "en", audio: "", duration: 1, mouth: [], scenes: [] };
export const Root: React.FC = () => (
  <Composition id="Reel" component={Reel} width={1080} height={1920} fps={FPS} durationInFrames={30} defaultProps={empty}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.ceil(props.duration * FPS) })} />
);
