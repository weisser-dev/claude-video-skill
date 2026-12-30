#!/usr/bin/env python3
"""Join the sampler takes into MP3 files, one voice after the other, and check them.

Usage: sampler.py <episode-id>     e.g. sampler.de   (run with .tts/kokoro/bin/python)
Writes out/voices/<lang>-<group>.mp3 and out/voices/<lang>.json with, per voice,
its number, start time, words per minute, pitch variation and word error rate.
The numbers only find broken takes. Which voice sounds best is decided by ear.
"""
import json, os, re, subprocess, sys
from pathlib import Path
import numpy as np, soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
os.environ.setdefault("HF_HOME", str(ROOT / ".tts/hf"))
SR, FF = 24000, str(ROOT / ".tts/ffmpeg")


def load_clean(path):
    """Mono 24 kHz, silence trimmed at both ends, loudness -16 LUFS."""
    raw = subprocess.run([FF, "-v", "error", "-i", str(path), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                          "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    loud = np.where(np.abs(x) > 0.01)[0]
    return x[max(0, loud[0] - SR // 20): loud[-1] + SR // 8] if len(loud) else x


def pitch_spread(x):
    """Standard deviation of the pitch in semitones: low = monotone."""
    size, f0 = 1024, []
    for i in range(0, len(x) - size, size // 2):
        w = x[i:i + size] * np.hanning(size)
        if np.sqrt(np.mean(w ** 2)) < 0.02:
            continue
        ac = np.fft.irfft(np.abs(np.fft.rfft(w, size * 2)) ** 2)[:size]
        lo, hi = SR // 400, SR // 70
        k = lo + int(np.argmax(ac[lo:hi]))
        if ac[k] > 0.45 * ac[0]:
            f0.append(SR / k)
    f0 = np.array(f0)
    if len(f0) < 10:
        return 0.0
    st = 12 * np.log2(f0 / np.median(f0))
    return float(np.std(st[np.abs(st) < 9]))  # drop octave errors


def words(text):
    return re.findall(r"\w+", text.lower().replace("-", " "))


def wer(ref, hyp):
    d = np.arange(len(hyp) + 1)
    for i, r in enumerate(ref, 1):
        prev, d[0] = d.copy(), i
        for j, h in enumerate(hyp, 1):
            d[j] = min(prev[j] + 1, d[j - 1] + 1, prev[j - 1] + (r != h))
    return d[-1] / len(ref)


def main():
    from faster_whisper import WhisperModel
    sys.path.insert(0, str(ROOT / "tts"))
    import config
    from synth import number_word
    ep = json.loads(config.episode(sys.argv[1]).read_text())
    voices, lang = config.voices(), ep["lang"]
    whisper = WhisperModel("small", device="cpu", compute_type="int8", cpu_threads=6)
    out = ROOT / "out/voices"
    out.mkdir(parents=True, exist_ok=True)
    groups, rows = {}, []
    for vid, v in voices.items():
        take = ROOT / "out/audio" / ep["id"] / vid
        if not (take / "gen.json").exists():
            continue
        gen, x = json.loads((take / "gen.json").read_text()), load_clean(sorted(take.glob("0*.wav"))[0])
        text = ep["scenes"][0]["say"].replace("{n}", number_word(gen["number"], lang))
        segs, _ = whisper.transcribe(x[::1] if SR == 16000 else np.interp(
            np.arange(0, len(x), SR / 16000), np.arange(len(x)), x).astype(np.float32), language=lang)
        heard = " ".join(s.text for s in segs)
        group = "extra" if v["engine"] in ("pocket", "kokoro") and vid not in STARS else "main"
        g = groups.setdefault(group, {"audio": [], "t": 0.0})
        rows.append({"n": gen["number"], "voice": vid, "file": f"{lang}-{group}.mp3", "start": round(g["t"], 1),
                     "seconds": round(len(x) / SR, 1), "wpm": round(len(words(text)) / (len(x) / SR) * 60),
                     "pitch_sd": round(pitch_spread(x), 2), "wer": round(float(wer(words(text), words(heard))), 2),
                     "render_s": gen["seconds"], "heard": heard.strip()})
        g["audio"] += [x, np.zeros(int(SR * 0.9), np.float32)]
        g["t"] += len(x) / SR + 0.9
        print(rows[-1], flush=True)
    for name, g in groups.items():
        subprocess.run([FF, "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-b:a", "160k",
                        str(out / f"{lang}-{name}.mp3")], input=np.concatenate(g["audio"]).tobytes(), check=True)
    (out / f"{lang}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1))


STARS = {"pocket-juergen", "pocket-peter-yearsley", "pocket-alba", "kokoro-am-michael", "kokoro-af-heart", "kokoro-af-bella", "kokoro-am-puck"}

if __name__ == "__main__":
    main()
