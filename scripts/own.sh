#!/usr/bin/env bash
# Connect own animations: local/visuals.tsx exports `own`, a record like the one in src/visuals.tsx.
# Writes src/own.ts (not in git), so the public code also builds without a local/ folder.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f local/visuals.tsx ]; then
  echo 'export { own } from "../local/visuals";'
else
  printf 'import type { VisualProps } from "./types";\nexport const own: Record<string, React.FC<VisualProps>> = {};\n'
fi > src/own.ts
