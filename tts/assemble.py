#!/usr/bin/env python3
"""Turn the takes of one voice into the final audio track and the Remotion props.

Usage: assemble.py <episode-id> <voice>[,<voice>...]   (run with .tts/kokoro/bin/python)
Trims every scene, joins them with a short breath, aligns the words with Whisper
and writes public/audio/<episode>.<voice>.wav and out/props/<episode>.<voice>.json.
"""
import json, sys
from difflib import SequenceMatcher
import numpy as np, soundfile as sf
import config
from sampler import ROOT, SR, load_clean, wer, words

GAP, FPS = 0.16, 30  # seconds between two scenes


def spoken(text):
    """Words to compare; Whisper writes "0" for "null"/"zero" and cannot tell Claude from cloud."""
    same = {"null": "0", "zero": "0", "claude": "cloud", "klohd": "cloud", "clod": "cloud", "klod": "cloud", "clawd": "cloud"}
    return [same.get(w, w) for w in words(text.replace("$0", "zero dollars"))]


def align(script, heard, start, end):
    """Give every script word a time. Unmatched words share the time between neighbours."""
    a, b = ["".join(words(w)) for w in script], ["".join(words(h.word)) for h in heard]
    times = [None] * len(a)
    for m in SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(m.size):
            times[m.a + k] = (start + heard[m.b + k].start, start + heard[m.b + k].end)
    i = 0
    while i < len(times):
        if times[i] is None:
            j = i
            while j < len(times) and times[j] is None:
                j += 1
            lo = times[i - 1][1] if i else start
            hi = times[j][0] if j < len(times) else end
            step = max(hi - lo, 0.05) / (j - i)
            for k in range(i, j):
                times[k] = (lo + (k - i) * step, lo + (k - i + 1) * step)
            i = j
        i += 1
    return times


def main():
    from faster_whisper import WhisperModel
    ep = json.loads(config.episode(sys.argv[1]).read_text())
    whisper = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=6)
    for vid in sys.argv[2].split(","):
        track, scenes, t = [], [], 0.0
        for i, scene in enumerate(ep["scenes"]):
            folder = ROOT / "out/audio" / ep["id"] / vid
            best = None
            for f in sorted(folder.glob(f"{i}.take*.wav")) or [folder / f"{i}.wav"]:
                x = load_clean(f)
                x16 = np.interp(np.arange(0, len(x), SR / 16000), np.arange(len(x)), x).astype(np.float32)
                segs, _ = whisper.transcribe(x16, language=ep["lang"], word_timestamps=True)
                heard = [w for s in segs for w in s.words]
                text = " ".join(h.word.strip() for h in heard)
                errors = wer(spoken(scene["say"]), spoken(text))
                # Fewest wrong words first, then the length closest to a brisk 18 characters per second.
                score = (errors, abs(len(x) / SR - 0.4 - len(scene["say"]) / 18))
                print(f"{vid} {i} {f.stem}: {errors:.2f} {len(x) / SR:.1f}s {text}", flush=True)
                # "take": 2 in the episode file overrides the choice after listening.
                if f.stem == f"{i}.take{scene.get('take')}":
                    score = (-1, 0)
                if best is None or score < best[0]:
                    best = (score, x, heard, f.stem)
            _, x, heard, stem = best
            print(f"  -> {stem}", flush=True)
            # *word* in the script marks the keyword of the caption.
            script = scene["say"].split()
            plain = [w.replace("*", "") for w in script]
            end = t + len(x) / SR
            times = align(plain, heard, t, end)
            scenes.append({"visual": scene["visual"], "data": scene.get("data", {}), "start": round(t, 3),
                           "end": round(end + GAP + scene.get("pause", 0), 3),
                           "words": [{"text": p, "start": round(a, 3), "end": round(b, 3), "key": "*" in w}
                                     for w, p, (a, b) in zip(script, plain, times)]})
            if scene.get("theme"):
                # The look changes on this keyword ("end": after the last word) and stays until the next change.
                scenes[-1].update(theme=config.theme(scene["theme"]), themeAt=scene.get("themeAt", 0))
            track += [x, np.zeros(int((GAP + scene.get("pause", 0)) * SR), np.float32)]
            t = end + GAP + scene.get("pause", 0)
        track.append(np.zeros(int(0.4 * SR), np.float32))
        scenes[-1]["end"] = round(t + 0.4, 3)
        x = np.concatenate(track)
        step = SR // FPS
        rms = np.array([np.sqrt(np.mean(x[k:k + step] ** 2)) for k in range(0, len(x), step)])
        mouth = np.clip(rms / (np.percentile(rms, 95) + 1e-6), 0, 1)
        name = f"{ep['id']}.{vid}"
        for d in ("public/audio", "out/props"):
            (ROOT / d).mkdir(parents=True, exist_ok=True)
        sf.write(ROOT / f"public/audio/{name}.wav", x, SR)
        (ROOT / f"out/props/{name}.json").write_text(json.dumps({
            "id": ep["id"], "lang": ep["lang"], "audio": f"audio/{name}.wav", "duration": round(len(x) / SR, 3),
            "handle": ep.get("handle"), "series": ep.get("series"), "theme": config.theme(), "mouth": [round(float(m), 2) for m in mouth], "scenes": scenes}, ensure_ascii=False))


if __name__ == "__main__":
    main()
