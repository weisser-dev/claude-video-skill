"""Settings of the skill, with the user's own files in local/ on top of the public defaults."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def read(path):
    return json.loads(path.read_text()) if path.exists() else {}


def voices():
    """Own voices come first, so an own "default_for" wins over the public one."""
    own, public = read(ROOT / "local/voices.json"), read(ROOT / "tts/voices.json")
    return {**own, **{k: v for k, v in public.items() if k not in own}}


def default_voice(lang):
    return next(k for k, v in voices().items() if lang in v.get("default_for", []))


def pronounce(lang):
    return {**read(ROOT / "tts/pronounce.json").get(lang, {}), **read(ROOT / "local/pronounce.json").get(lang, {})}


def theme(name="own"):
    """Colours of a public theme, or "own": local/theme.json on top of the themes it extends."""
    layers = [{"extends": name} if name != "own" else read(ROOT / "local/theme.json")]
    while layers[0].get("extends"):
        layers.insert(0, json.loads((ROOT / "themes" / f"{layers[0]['extends']}.json").read_text()))
    merged = read(ROOT / "themes/claude.json")
    for layer in layers:
        merged.update({k: v for k, v in layer.items() if k != "extends"})
    return merged


def episode(name):
    """An episode from local/episodes or episodes."""
    own = ROOT / "local/episodes" / f"{name}.json"
    return own if own.exists() else ROOT / "episodes" / f"{name}.json"


if __name__ == "__main__":
    # For scripts/render.sh: config.py <episode> [voice]  ->  "<voice> <engine> <episode file>"
    import sys
    path = episode(sys.argv[1])
    voice = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] else default_voice(json.loads(path.read_text())["lang"])
    print(voice, voices()[voice]["engine"], path.relative_to(ROOT))
