import "@fontsource/inter/500.css";
import "@fontsource/inter/800.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/instrument-serif/400-italic.css";

export const FPS = 30;
/** Colours of the reel. The values come from themes/ and local/theme.json through the props, see `applyTheme`. */
export const C = { accent: "#d97757", second: "#6a9bcc", third: "#e3b155", bg: "#161513", card: "#23211e", line: "#3b3833", text: "#faf9f5", dim: "#a19d92", bad: "#e5484d", mascot: true, handle: "" };
export type Theme = typeof C;
export const DEFAULT_THEME: Theme = { ...C };
export const applyTheme = (theme?: Partial<Theme>) => { Object.assign(C, theme); };
/** Look of every floating card. */
export const card = () => ({ background: C.card, border: `2px solid ${C.line}`, borderRadius: 32, boxShadow: "0 40px 90px #0006" }) as const;
export const F = { sans: "Inter, sans-serif", mono: "'JetBrains Mono', monospace", serif: "'Instrument Serif', serif" };
