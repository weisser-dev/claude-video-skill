#!/usr/bin/env python3
"""Turn the takes of one voice into the final audio track and the Remotion props.

Usage: assemble.py <episode-id> <voice>[,<voice>...]   (run with .tts/kokoro/bin/python)
Trims every scene, gives every sentence end a clear pause, aligns the words with Whisper
and writes public/audio/<episode>.<voice>.wav and out/props/<episode>.<voice>.json.
"""
import json, sys
from difflib import SequenceMatcher
import numpy as np, soundfile as sf
import config
from sampler import ROOT, SR, load_clean, wer, words

FPS = 30
# Seconds of silence. A sentence that ends must not sound like it goes on, so its pause is longer than a comma
# (0.2 to 0.3 s) and the same everywhere. QUESTION: the viewer needs a moment to think.
SENTENCE, QUESTION, OTHER = 0.55, 0.7, 0.3
EDGE = 1 / 20 + 1 / 8  # what load_clean leaves before and after a take


def pause(word, inside=False):
    """Silence wanted after this word, or 0 where no sentence ends. "30." is a date, not an end."""
    word = word.replace("*", "").rstrip("\"“”»«')")
    if word.endswith("?"):
        return SENTENCE if inside else QUESTION
    if word.endswith((".", "!", "…")) and not word[:-1].isdigit():
        return SENTENCE
    return 0 if inside else OTHER


def breathe(x, plain, times):
    """Lengthen pauses that are too short between two sentences of one take. Cuts only where it is quiet."""
    h, out, last, shift, moved = SR // 100, [], 0, 0.0, []
    level = np.array([np.sqrt(np.mean(x[k:k + h] ** 2)) for k in range(0, len(x) - h + 1, h)])
    quiet = level < max(0.012, 0.04 * float(np.percentile(level, 95)))
    for i, (a, b) in enumerate(times):
        moved.append((a + shift, b + shift))
        want = pause(plain[i], True) if i + 1 < len(plain) and plain[i + 1].lstrip("\"„“»«'")[:1].isupper() else 0
        if not want:
            continue
        # The longest quiet stretch around the word border Whisper found.
        lo, hi = max(int((b - 0.3) * 100), last // h + 1), min(int((times[i + 1][0] + 0.3) * 100), len(quiet))
        run, best = 0, (0, 0)
        for k in range(lo, hi):
            run = run + 1 if quiet[k] else 0
            best = max(best, (run, k + 1))
        have, stop = best
        if have < 3 or have / 100 >= want:  # no real gap to cut in, or already long enough
            continue
        cut, add = (stop - have // 2) * h, want - have / 100
        out += [x[last:cut], np.zeros(int(add * SR), np.float32)]
        last, shift = cut, shift + int(add * SR) / SR
    return np.concatenate(out + [x[last:]]), moved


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
            x, times = breathe(x, plain, align(plain, heard, 0.0, len(x) / SR))
            end, gap = t + len(x) / SR, max(0.0, pause(plain[-1]) - EDGE) + scene.get("pause", 0)
            times = [(t + a, t + b) for a, b in times]
            scenes.append({"visual": scene["visual"], "data": scene.get("data", {}), "start": round(t, 3),
                           "end": round(end + gap, 3),
                           "words": [{"text": p, "start": round(a, 3), "end": round(b, 3), "key": "*" in w}
                                     for w, p, (a, b) in zip(script, plain, times)]})
            if scene.get("theme"):
                # The look changes on this keyword ("end": after the last word) and stays until the next change.
                scenes[-1].update(theme=config.theme(scene["theme"]), themeAt=scene.get("themeAt", 0))
            track += [x, np.zeros(int(gap * SR), np.float32)]
            t = end + gap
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
