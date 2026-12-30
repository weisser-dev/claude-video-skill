# Voices

Goal: a natural, energetic voice in German and English, local, on a CPU, free to use. Status 2026-12-30.

## Candidates

License and access were read from the Hugging Face API or the project repository.

| Model | Weights license | German | Tested here | Note |
| --- | --- | --- | --- | --- |
| [Qwen3-TTS 1.7B](https://github.com/QwenLM/Qwen3-TTS) VoiceDesign / CustomVoice | Apache-2.0 | yes | yes | Voice and mood from a text description; slow on CPU, used once per voice |
| [Chatterbox Multilingual V3](https://github.com/resemble-ai/chatterbox) | MIT | yes | yes | Needs a reference voice; we use a designed one, no real person |
| [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) | CC-BY-4.0 | yes (`german_24l`) | yes | Very light; only one native German voice (`juergen`) |
| [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) | Apache-2.0 | **no** | yes (EN) | Fastest; `am_michael` is the old, too robotic baseline |
| [VoxCPM2](https://github.com/OpenBMB/VoxCPM) | Apache-2.0 | yes | no | Good German error rate in its own paper; next candidate |
| [ZONOS3-Mini](https://huggingface.co/Zyphra/ZONOS3-Mini) | Apache-2.0 | yes | no | 100M parameters, next candidate |
| [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) | OpenRAIL | yes | no | Use restrictions, repository archived |
| [Piper](https://github.com/OHF-Voice/piper1-gpl) | engine GPL-3.0 | yes | no | Fast, but clearly synthetic by reputation |
| [F5-TTS](https://huggingface.co/SWivid/F5-TTS), XTTS-v2 | CC-BY-NC-4.0 / Coqui license | - | no | Not usable for commercial reels |
| Dia2, Orpheus, Sesame CSM, StyleTTS2 | mostly Apache-2.0 / MIT | English first | no | No official German model found |

A [developer's blind test](https://github.com/Shinigami92/lodestorm/pull/129) with about 140 takes also ended with
Qwen3-TTS, and found that German cloned from an English reference keeps an English accent. So every language
gets its own reference here.

## Setup notes (what went wrong and how it was fixed)

`scripts/setup.sh` contains all of this.

1. **Qwen3-TTS 1.7B was unusable on a desktop CPU.** One 15 s clip was not finished after 6 minutes: bfloat16 is
   emulated on CPUs without AMX/AVX512, and float32 needs too much RAM. Fix (`fast_on_cpu` in `tts/synth.py`): keep the
   weights in bfloat16 and widen them layer by layer while computing, run the rest in float32. About 19 s per second
   of speech on an i5-14600K that was busy with a VM; peak 6.7 GB. Good enough to design a voice once.
2. **Dead end: int8.** PyTorch dynamic int8 was seven times faster, but the speech was damaged: Whisper could not
   understand one German take, English lost words. It sounded plausible to someone judging only the timbre. Lesson:
   **always transcribe a take before you let somebody rate it.**
3. **Pocket TTS 4.0.1 crashes with `tokenizers` 1.x** (`get_vocab_size`). Fix: `tokenizers<1`.
4. **Remotion's ffmpeg is stripped down** (no `fps`, no `tile`). Fix: full ffmpeg from `imageio-ffmpeg`.
5. **Do not take RAM from other work.** `tts/run.sh` puts each job in a cgroup with a hard limit, so only the
   job itself is killed when it grows too large. This happened several times during setup and nothing else was hit.
6. **Takes can ramble or stop early.** `tts/synth.py` compares the length with the text and tries up to three more seeds.
7. **Chatterbox V3 is not on PyPI yet** (0.1.7 has no `t3_model`). `scripts/setup.sh` installs a fixed commit from the
   official repository.

8. **A similar description is not the same voice.** Designing a "matching" German voice gave a different woman (speaker
   similarity 0.70 to the chosen take; two halves of that take reach 0.95). Always clone the take the user picked, and
   measure it, for example with the Chatterbox voice encoder.

## Default voice: `clear`

Synthetic, there is no real speaker. Designed once with Qwen3-TTS VoiceDesign 1.7B (seed 7), one reference per language,
then cloned with the small 0.6B Base model in float32: three takes per sentence, `temperature` 0.75, natural tempo.
Description: "around thirty, native speaker without accent, clear, friendly mid-range voice, brisk, lively, normal everyday
speech, no exaggerated emphasis".

What helped when tuning a voice with somebody who listens:

- `temperature` 0.6 sounded a bit flat, 0.9 more emotional.
- With its transcript a reference passes on rhythm and emphasis, without it (no `.txt` file) only the voice print. The
  transcript version came closer to the original: 0.93 against 0.92 speaker similarity (two halves of the original: 0.95).
- That works even for a reference without real words, as long as the transcript spells what is heard.
- A longer reference (15 s instead of 7 s) was not better and added words that were not in the script.

### One person in two languages

A design description gives a different person per language (speaker similarity 0.76 for the same description and seed). Clone
both languages from one recording instead. With a reference in another language, `"voice_only": ["de"]` is needed in the
voice entry: it leaves out the transcript for German. With the transcript the German words were garbled.

## Pronunciation

`tts/pronounce.json` holds spellings for the voice only; `"pronounce": {"de": {...}}` of a voice overrides it.
The captions keep the normal spelling. The same spelling does not work for every voice. "Claude" (/klɔːd/) checked with a
phoneme recognizer (`facebook/wav2vec2-lv-60-espeak-cv-ft`):

| Voice | Klohd | Clawd | Claude |
| --- | --- | --- | --- |
| `clear` DE | klo-di, wrong | klɔt, good | - |
| test voice 2, male DE | spelled out, wrong | klɔt, good | - |
| test voice 3, male DE | kloːd, good | klaʊt, wrong | - |
| test voice 4, female DE | kloːt, good | kloːd, good | - |
| test voice 5, female EN | - | once klaʊd, wrong | klɑːd, good (American) |

Whisper does not find such mistakes, it writes "Claude" for all of them. Check important names with a phoneme model or by ear.

## Add another synthetic voice

1. Let Qwen3-TTS VoiceDesign (1.7B, `qwen-design` in `tts/voices.json`) speak a sentence from a description.
2. Check it with Whisper, let the user listen, keep the chosen take unchanged.
3. Save a clean 5-10 s excerpt as `local/voices/<name>.wav`, its exact text as `local/voices/<name>.txt`, and add an entry
   to `local/voices.json` that looks like `clear`, with `"ref": "local/voices/<name>"`.

Clone only synthetic voices, never a real person.
