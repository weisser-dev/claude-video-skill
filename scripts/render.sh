#!/usr/bin/env bash
# Render one episode with one voice. Usage: scripts/render.sh <episode> [voice]
# Without a voice, the default for the language of the episode is used ("default_for" in the voice files).
# Colours, own voices and episodes in local/ win over the public ones.
set -euo pipefail
cd "$(dirname "$0")/.."
ep=$1
read -r voice engine file < <(python3 tts/config.py "$ep" "${2:-}")
name=$ep.$voice
scripts/own.sh
export HF_HOME=$PWD/.tts/hf
# A graphics card makes the voice about ten times faster. local/gpu-run.sh decides if the card may be used right now;
# if it says no or has to let go, the processor goes on with the next scene.
export TTS_RUN="$$-$(date +%s)"
gpu() { [ "$engine" = qwen-clone ] && [ -x .tts/qwen-gpu/bin/python ] && [ -x local/gpu-run.sh ] &&
  GPU_FREE=6500 TTS_DEVICE=cuda:0 PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True local/gpu-run.sh .tts/qwen-gpu/bin/python -W ignore tts/synth.py "$engine" "$voice" "$file"; }
# local/remote.sh may let another machine do a part; it exits with an error when that is not possible.
remote() { [ -x local/remote.sh ] && local/remote.sh "$@"; }
gpu || { [ "$engine" = qwen-clone ] && remote voice "$engine" "$voice" "$file"; } || tts/run.sh ".tts/${engine%%-*}/bin/python" -W ignore tts/synth.py "$engine" "$voice" "$file"
TTS_MEM=2G tts/run.sh .tts/kokoro/bin/python -W ignore tts/assemble.py "$ep" "$voice"
remote render "$name" || TTS_MEM=4G tts/run.sh npx remotion render src/index.ts Reel "out/$name.raw.mp4" --props="out/props/$name.json" \
  --codec=h264 --crf=18 --pixel-format=yuv420p --color-space=bt709 --concurrency=4 --log=error
# Reels are mastered around -14 LUFS; the picture is copied unchanged.
.tts/ffmpeg -v error -y -i "out/$name.raw.mp4" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 48000 \
  -c:a aac -b:a 192k -movflags +faststart "out/$name.mp4"
rm "out/$name.raw.mp4"
echo "out/$name.mp4"
