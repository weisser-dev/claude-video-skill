import { useCurrentFrame } from "remotion";
import { C } from "./theme";

/** "Klip", a small clapperboard robot. The clap stick is its mouth and opens with the voice. */
export const Mascot: React.FC<{ mouth: number; accent: string; size?: number; look?: number; /** Opening of the clap stick in degrees, instead of the voice. */ open?: number }> = ({ mouth, accent, size = 420, look = 0, open }) => {
  const f = useCurrentFrame();
  if (!C.mascot) return null;
  const blink = f % 95 > 90 ? 0.12 : 1;
  const bob = Math.sin(f / 9) * 5;
  const stripes = [0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${20 + i * 48} 0h24l-16 34h-24z`} fill={C.bg} />);
  return (
    <svg width={size} height={size} viewBox="0 0 280 280" style={{ overflow: "visible", transform: `translateY(${bob}px)` }}>
      <ellipse cx="140" cy={268 - bob / 2} rx="86" ry="9" fill="#000" opacity=".45" />
      <path d={`M84 226v26M196 226v26`} stroke={accent} strokeWidth="16" strokeLinecap="round" />
      <path d={`M24 150q-26 ${10 + Math.sin(f / 6) * 14} -14 38M256 150q26 ${10 - Math.sin(f / 6) * 14} 14 38`} stroke={accent} strokeWidth="13" strokeLinecap="round" fill="none" />
      <g transform={`rotate(${-(open ?? 4 + mouth * 24)} 26 84)`}>
        <rect x="20" y="42" width="240" height="34" rx="8" fill={accent} />
        <g transform="translate(20 42)" style={{ clipPath: "inset(0 round 8px)" }}>{stripes}</g>
      </g>
      <rect x="20" y="82" width="240" height="150" rx="22" fill={accent} />
      <rect x="38" y="100" width="204" height="114" rx="14" fill={C.bg} />
      {[96, 184].map((x) => (
        <rect key={x} x={x - 13 + look * 8} y={157 - 21 * blink} width="26" height={42 * blink} rx="13" fill={accent} />
      ))}
      <circle cx="26" cy="84" r="7" fill={C.text} />
    </svg>
  );
};
