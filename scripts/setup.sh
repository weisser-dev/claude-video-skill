#!/usr/bin/env bash
# Local setup: everything lands in .tts/ and node_modules/, nothing system-wide.
# Usage: scripts/setup.sh                                       the approved voices (Qwen)
#        scripts/setup.sh qwen kokoro pocket chatterbox         all engines, only to compare voices
#        scripts/setup.sh qwen qwen-gpu                         additionally the voice on an NVIDIA card
# Needs Linux or macOS, python3 with venv, Node 20+.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .tts && cd .tts
export UV_CACHE_DIR=$PWD/uvcache UV_PYTHON_INSTALL_DIR=$PWD/python HF_HOME=$PWD/hf
CPU=https://download.pytorch.org/whl/cpu
[ -x uvenv/bin/uv ] || { python3 -m venv uvenv; uvenv/bin/pip -q install uv; }
venv() { [ -d "$1" ] || uvenv/bin/uv venv -q --python 3.11 "$1"; }
pip() { uvenv/bin/uv pip install -q --python "$1/bin/python" "${@:2}"; }

# This venv is always needed: holds Whisper (word timing) and ffmpeg.
venv kokoro; pip kokoro kokoro-onnx soundfile numpy faster-whisper imageio-ffmpeg
ln -sf "$(kokoro/bin/python -c 'import imageio_ffmpeg as i; print(i.get_ffmpeg_exe())')" ffmpeg

for engine in "${@:-qwen}"; do
  case $engine in
    kokoro)
      for f in kokoro-v1.0.onnx voices-v1.0.bin; do
        [ -f $f ] || curl -fL -o $f https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f
      done ;;
    pocket)
      venv pocket; pip pocket torch --index-url $CPU
      pip pocket pocket-tts soundfile 'tokenizers<1' ;;  # 1.x removed get_vocab_size()
    qwen)
      venv qwen; pip qwen torch torchaudio --index-url $CPU
      pip qwen qwen-tts soundfile ;;
    qwen-gpu)  # NVIDIA card with 8 GB, about ten times faster; used through local/gpu-run.sh
      venv qwen-gpu; pip qwen-gpu torch torchaudio --index-url https://download.pytorch.org/whl/cu126
      pip qwen-gpu qwen-tts soundfile ;;
    chatterbox)
      venv chatterbox; pip chatterbox torch==2.6.0 torchaudio==2.6.0 --index-url $CPU
      pip chatterbox chatterbox-tts 'setuptools<81'  # needs pkg_resources
      # PyPI 0.1.7 does not know the V3 model yet
      pip chatterbox --no-deps 'chatterbox-tts @ git+https://github.com/resemble-ai/chatterbox@cc812d31d4a9b05452a1b906b086f5417a4cbd4a' ;;
    *) echo "unknown engine: $engine" >&2; exit 1 ;;
  esac
done
cd .. && npm ci
echo "Ready. Model weights are downloaded on first use into .tts/hf."
