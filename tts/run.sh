#!/usr/bin/env bash
# Run a heavy job without hurting the rest of the machine: hard RAM cap (the job
# gets OOM-killed, not a VM), low priority, limited threads.
# Usage: tts/run.sh <command...>   (TTS_MEM=7G TTS_THREADS=8)
set -euo pipefail
export OMP_NUM_THREADS="${TTS_THREADS:-8}" MKL_NUM_THREADS="${TTS_THREADS:-8}"
if command -v systemd-run >/dev/null && [ "$(id -u)" = 0 ]; then
  exec systemd-run --scope --quiet -p MemoryMax="${TTS_MEM:-7G}" -p MemorySwapMax=1G \
    -p CPUWeight=20 nice -n 15 "$@"
fi
exec nice -n 15 "$@"
