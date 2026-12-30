# claude-video-skill

A Claude Code skill that makes animated explainer reels: script, picture, word-synced captions and a natural
AI voice in German or English. It runs locally on a normal CPU and needs no paid API.

Examples: [German](examples/intro.de.mp4) and [English](examples/intro.en.mp4), 8 seconds each.

## Install

Paste this into [Claude Code](https://claude.com/claude-code):

```text
Install the skill https://github.com/weisser-dev/claude-video-skill and set everything up.
```

Or do it by hand:

```bash
git clone https://github.com/weisser-dev/claude-video-skill ~/.claude/skills/claude-video-skill
cd ~/.claude/skills/claude-video-skill
scripts/setup.sh
scripts/render.sh intro.en                # -> out/intro.en.clear.mp4
```

Claude asks how your videos should look. Without an answer they get the standard look, Claude orange on dark.
Then ask: "Make a reel about ...". The steps it follows are in [SKILL.md](SKILL.md).

You need Linux or macOS (tested on Linux only), Node 20+, Python 3 with venv, curl and git, about 8 GB RAM for the voice
and about 6 GB of disk space. The first render downloads the voice model. One minute of video takes about 22 minutes on an
i5-14600K without a graphics card.

## Your own look and voice

Everything personal lives in `local/`, which git ignores and which wins over the public files:

| File | Purpose |
| --- | --- |
| `local/theme.json` | colours, handle, mascot on or off; `"extends": "claude-light"` for a light look |
| `local/voices.json`, `local/voices/` | own synthetic voices |
| `local/pronounce.json` | spellings for the voice only |
| `local/episodes/` | your scripts |

To keep it safe, make `local/` a private repository of its own and clone it into the skill folder.

## How it works

| Step | File |
| --- | --- |
| Script and scenes | `episodes/*.json` |
| Voices and their settings | `tts/voices.json`, references in `voices/` |
| Speech | `tts/synth.py` (Qwen3-TTS, Chatterbox, Pocket TTS, Kokoro) |
| Trim, word timing, mouth movement | `tts/assemble.py` (faster-whisper) |
| Look | `themes/` |
| Video | `src/` (Remotion) |
| All of it in one go | `scripts/render.sh` |
| Voice comparison as MP3 | `tts/sampler.py` |

`tts/run.sh` caps memory and priority, so a render does not disturb other work on the machine.

## Docs

- [What good reference reels do](docs/templates.md)
- [Voices: research, setup notes, comparison](docs/voices.md)
- [Other Claude video skills](docs/research.md)

## License

MIT for this repository. The parts it uses have their own terms, above all
[Remotion](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md): free for individuals and small companies
(up to 3 people), larger companies need a license. Model licenses are listed in `docs/voices.md`.
Label AI voices as such where a platform or law asks for it.
