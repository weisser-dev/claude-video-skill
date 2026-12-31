#!/usr/bin/env python3
"""Synthesize every scene of an episode with one or more voices of one engine.

Usage: synth.py <engine> <voice-id>[,<voice-id>...] <episode.json>...
Run it with the venv of the engine (.tts/<venv>/bin/python). Writes
out/audio/<episode>/<voice>/<scene>.wav and gen.json (seconds spent).
Cloning voices speak like the clip in "ref" (<ref>.wav plus transcript <ref>.txt).
A reference in the language of the text avoids a foreign accent.
"""
import json, os, re, sys, time
from pathlib import Path

import config

ROOT = Path(__file__).resolve().parent.parent
os.environ.setdefault("HF_HOME", str(ROOT / ".tts" / "hf"))
LANG_NAMES = {"de": "German", "en": "English"}


def reference(v, lang):
    """Path without suffix of the reference clip: <path>.wav and its transcript <path>.txt."""
    path = str(ROOT / v["ref"].replace("{lang}", lang))
    if not Path(path + ".wav").exists():
        sys.exit(f"reference {path}.wav is missing")
    return path


def alter(path, v):
    """Shift pitch (semitones, formants move along) and tempo."""
    if not v.get("pitch") and not v.get("tempo"):
        return
    import subprocess
    tmp = path.with_suffix(".tmp.wav")
    subprocess.run([str(ROOT / ".tts/ffmpeg"), "-v", "error", "-y", "-i", str(path), "-af",
                    f"rubberband=pitch={2 ** (v.get('pitch', 0) / 12):.4f}:tempo={v.get('tempo', 1)}:formant=shifted",
                    str(tmp)], check=True)
    tmp.replace(path)


def number_word(n, lang):
    """1-99 as a word: the models read digits less reliably."""
    if lang == "de":
        ones = "null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn".split()
        tens = "- - zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig".split()
        if n < 20:
            return ones[n]
        return tens[n // 10] if n % 10 == 0 else ("ein" if n % 10 == 1 else ones[n % 10]) + "und" + tens[n // 10]
    ones = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
    tens = "- - twenty thirty forty fifty sixty seventy eighty ninety".split()
    if n < 20:
        return ones[n]
    return tens[n // 10] + ("" if n % 10 == 0 else "-" + ones[n % 10])


def fast_on_cpu(model):
    """Make a bfloat16 Qwen3-TTS model usable on CPUs without AMX/AVX512.

    There bfloat16 arithmetic is emulated and very slow, and float32 weights need
    twice the memory. So the big transformer keeps its bfloat16 weights and widens
    them layer by layer while computing; everything else runs in float32.
    Do not use dynamic int8 here: it is faster, but the speech turned to gibberish.
    """
    import torch

    scratch = {}  # one reused float32 buffer per shape, fresh ones cost page faults

    class WideningLinear(torch.nn.Module):
        def __init__(self, linear):
            super().__init__()
            self.weight, self.bias = linear.weight, linear.bias

        def forward(self, x):
            bias = None if self.bias is None else self.bias.float()
            wide = scratch.get(self.weight.shape)
            if wide is None:
                wide = scratch[self.weight.shape] = torch.empty(self.weight.shape, dtype=torch.float32)
            wide.copy_(self.weight.detach())
            return torch.nn.functional.linear(x.float(), wide, bias)

    for parent in list(model.talker.model.layers.modules()):
        for name, child in list(parent.named_children()):
            if type(child) is torch.nn.Linear:
                setattr(parent, name, WideningLinear(child))
    for module in model.modules():
        if not isinstance(module, WideningLinear):
            for t in (*module.parameters(recurse=False), *module.buffers(recurse=False)):
                if t.dtype == torch.bfloat16:
                    t.data = t.data.float()
    # The audio decoder is not part of the module tree.
    model.speech_tokenizer.model.float()


def fit_small_card(tts, device):
    """Put a Qwen3-TTS model on a card with 4 GB, computing exactly as on a large one.

    The word table (1.2 GB) stays in main memory: it is only looked up, a few rows per sentence.
    """
    import torch

    class HostEmbedding(torch.nn.Module):
        def __init__(self, table):
            super().__init__()
            self.table = [table]  # in a list, so that .to(device) does not find it

        def forward(self, ids):
            return self.table[0](ids.cpu()).to(ids.device)

    inner = tts.model.talker.model
    inner.text_embedding = HostEmbedding(inner.text_embedding)
    tts.model.to(device)
    tts.device = torch.device(device)
    # The audio decoder is not part of the module tree.
    tts.model.speech_tokenizer.model.to(device)
    tts.model.speech_tokenizer.device = tts.device


def load(engine, cfg):
    """Return f(text, lang, voice_cfg, episode_id) -> (samples, sample_rate)."""
    if engine == "kokoro":
        from kokoro_onnx import Kokoro
        model = Kokoro(str(ROOT / ".tts/kokoro-v1.0.onnx"), str(ROOT / ".tts/voices-v1.0.bin"))
        return lambda text, lang, v, ep: model.create(text, voice=v["voice"], speed=v["speed"], lang="en-us")

    if engine == "pocket":
        from pocket_tts import TTSModel
        model = TTSModel.load_model(language=cfg["model"])  # one model per language
        state = {}

        def pocket(text, lang, v, ep):
            if v["voice"] not in state:
                state[v["voice"]] = model.get_state_for_audio_prompt(v["voice"])
            return model.generate_audio(state[v["voice"]], text).numpy(), model.sample_rate
        return pocket

    if engine in ("qwen-design", "qwen-custom"):
        import torch
        from qwen_tts import Qwen3TTSModel
        kind = "VoiceDesign" if engine == "qwen-design" else "CustomVoice"
        model = Qwen3TTSModel.from_pretrained(
            f"Qwen/Qwen3-TTS-12Hz-1.7B-{kind}", device_map="cpu", dtype=torch.bfloat16)
        fast_on_cpu(model.model)

        def qwen(text, lang, v, ep):
            torch.manual_seed(v["seed"])
            args = dict(text=text, language=LANG_NAMES[lang], instruct=v["instruct"],
                        max_new_tokens=500)  # 40 s, stops runaway takes
            if engine == "qwen-design":
                wavs, sr = model.generate_voice_design(**args)
            else:
                wavs, sr = model.generate_custom_voice(speaker=v["speaker"], **args)
            return wavs[0], sr
        return qwen

    if engine == "qwen-clone":
        import torch
        from qwen_tts import Qwen3TTSModel
        # The small model fits into memory as float32, so it needs no tricks. Only a card with 4 GB does (TTS_SMALL_CARD=1).
        device, small = os.environ.get("TTS_DEVICE", "cpu"), os.environ.get("TTS_SMALL_CARD") == "1"
        model = Qwen3TTSModel.from_pretrained(
            "Qwen/Qwen3-TTS-12Hz-0.6B-Base", device_map="cpu" if small else device, dtype=torch.float32)
        if small:
            fit_small_card(model, device)
        prompts = {}

        def clone(text, lang, v, ep):
            torch.manual_seed(v["seed"])
            ref, temp = reference(v, lang), v.get("temperature", 0.9)
            # With a transcript the clone also copies the way of speaking, without it only the voice.
            # "voice_only": ["de"] is needed when the reference speaks another language, else the words get lost.
            transcript = Path(ref + ".txt")
            full = transcript.exists() and lang not in v.get("voice_only", [])
            mode = {"ref_text": transcript.read_text().strip()} if full else {"x_vector_only_mode": True}
            if (ref, full) not in prompts:
                prompts[ref, full] = model.create_voice_clone_prompt(ref_audio=ref + ".wav", **mode)
            several = isinstance(text, list)  # several takes at once, only worth it on a graphics card
            wavs, sr = model.generate_voice_clone(
                text=text, language=[LANG_NAMES[lang]] * len(text) if several else LANG_NAMES[lang],
                voice_clone_prompt=prompts[ref, full], max_new_tokens=300,
                temperature=temp, subtalker_temperature=temp)
            return (wavs if several else wavs[0]), sr
        return clone

    if engine == "chatterbox":
        import torch
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
        model = ChatterboxMultilingualTTS.from_pretrained(device="cpu", t3_model="v3")

        def chatterbox(text, lang, v, ep):
            torch.manual_seed(v["seed"])
            ref = reference(v, lang) + ".wav"
            wav = model.generate(text, language_id=lang, audio_prompt_path=ref,
                                 exaggeration=v["exaggeration"], cfg_weight=v["cfg_weight"])
            return wav.squeeze(0).numpy(), model.sr
        return chatterbox

    sys.exit(f"unknown engine {engine}")


def save(path, wav, sr, v):
    """Under its final name a file is always complete, even if the process is killed."""
    import soundfile as sf
    tmp = path.with_name("part-" + path.name)
    sf.write(tmp, wav, sr)
    alter(tmp, v)
    tmp.replace(path)


def main():
    engine, voice_ids, episodes = sys.argv[1], sys.argv[2].split(","), sys.argv[3:]
    voices = config.voices()
    generate, loaded = None, None
    if voice_ids == ["all"]:
        voice_ids = [k for k, v in voices.items() if v["engine"] == engine]
    # Outer loop over episodes: some engines need another model per language.
    for path, vid in [(p, v) for p in episodes for v in voice_ids]:
        v = dict(voices[vid])
        assert v["engine"] == engine, f"{vid} is not a {engine} voice"
        ep = json.loads(Path(path).read_text())
        if ep["lang"] not in v["langs"]:
            continue
        if isinstance(v.get("model"), dict):
            v["model"] = v["model"][ep["lang"]]
        out = ROOT / "out/audio" / ep["id"] / vid
        # SCENES=3,7 speaks only these scenes again and keeps all others.
        only = {int(n) for n in os.environ.get("SCENES", "").split(",") if n}
        if (out / "gen.json").exists() and not os.environ.get("FORCE") and not only:
            continue
        if generate is None or loaded != v.get("model"):
            generate, loaded = load(engine, v), v.get("model")
        out.mkdir(parents=True, exist_ok=True)
        # TTS_RUN names one render: a second try with the same name goes on after the last complete scene.
        run, mark = os.environ.get("TTS_RUN"), out / "run.txt"
        resume = bool(run) and mark.exists() and mark.read_text() == run
        for old in out.glob("*.wav"):
            if old.name.startswith("part-") or not resume and (not only or int(old.name.split(".")[0]) in only):
                old.unlink()
        mark.write_text(run or "")
        # Position of the voice among all voices of this language, for the sampler.
        number = [k for k, x in voices.items() if ep["lang"] in x["langs"]].index(vid) + 1
        # SEED_OFFSET: speak differently than last time, for a scene that came out wrong. File names stay the same.
        offset = int(os.environ.get("SEED_OFFSET") or 0)
        start = time.time()
        for i, scene in enumerate(ep["scenes"]):
            if only and i not in only:
                continue
            names = [f"{i}.take{t}.wav" for t in range(v["seed"], v["seed"] + v["takes"])] if v.get("takes") else [f"{i}.wav"]
            if resume and all((out / n).exists() for n in names):
                print(f"{vid} scene {i}: already there", flush=True)
                continue
            text = scene.get("tts", scene["say"]).replace("*", "").replace("{n}", number_word(number, ep["lang"]))
            for word, spelling in {**config.pronounce(ep["lang"]), **v.get("pronounce", {}).get(ep["lang"], {})}.items():
                text = re.sub(rf"\b{re.escape(word)}\b", spelling, text)
            if v.get("takes"):
                # Several takes per scene, assemble.py keeps the best one.
                if engine == "qwen-clone" and os.environ.get("TTS_DEVICE", "cpu") != "cpu" and os.environ.get("TTS_SMALL_CARD") != "1":
                    wavs, sr = generate([text] * v["takes"], ep["lang"], {**v, "seed": v["seed"] + offset}, ep["id"])
                    for n, wav in enumerate(wavs):
                        save(out / names[n], wav, sr, v)
                    continue
                for take in range(v["seed"], v["seed"] + v["takes"]):
                    wav, sr = generate(text, ep["lang"], {**v, "seed": take + offset}, ep["id"])
                    save(out / f"{i}.take{take}.wav", wav, sr, v)
                    if os.environ.get("TTS_SMALL_CARD") == "1":
                        import torch
                        torch.cuda.empty_cache()  # the next take needs other sizes, and the card is nearly full
                continue
            # Sampling models sometimes ramble or stop early: retry with the next seed.
            for attempt in range(4):
                wav, sr = generate(text, ep["lang"], {**v, "seed": v.get("seed", 0) + attempt + offset}, ep["id"])
                ratio = len(wav) / sr / (0.6 + len(text) / 15)  # about 15 characters per second
                if "seed" not in v or 0.6 < ratio < 1.6:
                    break
                print(f"{vid} scene {i}: {len(wav) / sr:.1f}s does not fit the text, new seed", flush=True)
            save(out / f"{i}.wav", wav, sr, v)
        seconds = round(time.time() - start, 1)
        (out / "gen.json").write_text(json.dumps({"seconds": seconds, "number": number}))
        print(f"{ep['id']} {vid}: {seconds}s", flush=True)


if __name__ == "__main__":
    main()
