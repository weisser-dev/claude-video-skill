import { useCurrentFrame, interpolate } from "remotion";
import { C, F, FPS } from "./theme";
import type { Word } from "./types";

/** Split words into chunks of 1-4 words; punctuation always ends a chunk. */
const chunk = (words: Word[]) => {
  const out: Word[][] = [[]];
  for (const w of words) {
    const last = out[out.length - 1];
    const chars = last.reduce((n, x) => n + x.text.length, 0);
    if (last.length && (last.length >= 4 || chars + w.text.length > 20 || /[.,!?:]$/.test(last[last.length - 1].text))) out.push([w]);
    else last.push(w);
  }
  return out;
};

/** Word-by-word captions: each word appears out of a blur when it is spoken. */
export const Captions: React.FC<{ words: Word[]; accent: string }> = ({ words, accent }) => {
  const t = useCurrentFrame() / FPS;
  const chunks = chunk(words);
  // A chunk stays until the next one starts, so the screen is never empty.
  const i = chunks.findLastIndex((c) => t >= c[0].start - 0.06);
  if (i < 0) return null;
  return (
    <div style={{ position: "absolute", top: 270, left: 70, right: 70, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px 24px", fontFamily: F.sans, fontWeight: 800, fontSize: 92, letterSpacing: -3, lineHeight: 1.12 }}>
      {chunks[i].map((w, k) => {
        const p = interpolate(t, [w.start - 0.06, w.start + 0.12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const active = t < w.end + 0.05;
        return (
          <span key={k} style={{ opacity: p, filter: `blur(${(1 - p) * 14}px)`, transform: `translateY(${(1 - p) * 18}px)`, color: w.key ? C.bg : active ? C.text : C.dim, background: w.key ? accent : "none", padding: w.key ? "0 20px" : 0, borderRadius: 16 }}>
            {w.text}
          </span>
        );
      })}
    </div>
  );
};
