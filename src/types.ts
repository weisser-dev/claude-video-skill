import type { Theme } from "./theme";

export type Word = { text: string; start: number; end: number; key?: boolean };
export type SceneData = { visual: string; start: number; end: number; words: Word[]; data?: Record<string, unknown>; /** New look from the keyword number `themeAt` on, or after the last word. */ theme?: Theme; themeAt?: number | "end" };
/** Written by tts/assemble.py, passed to Remotion with --props. Times are in seconds. */
export type ReelProps = {
  id: string;
  lang: "de" | "en";
  audio: string;
  duration: number;
  handle?: string;
  /** Name of the series, shown as a badge above the picture. */
  series?: string;
  theme?: Partial<Theme>;
  /** Loudness 0-1 per video frame, moves the mascot's mouth. */
  mouth: number[];
  scenes: SceneData[];
};
/** What every visual gets. `cues` are the frames, counted from the scene start, at which the *keywords* are spoken. */
export type VisualProps = { accent: string; mouth: number; mouthAll: number[]; frames: number; from: number; lang: "de" | "en"; cues: number[]; /** Frame at which this scene changes the look. */ change?: number; data: Record<string, unknown> };
