# The reel pipeline and its gates

`reel-studio.awp.yaml` is an [AWP v1](https://agenticworkflowprotocol.org) manifest of how a reel is made:
router, research, script, **gate 1**, voice and picture, **gate 2**, test viewer, owner review, release in order.
Check it with `npx @agenticworkflowprotocol/validator validate --strict awp/reel-studio.awp.yaml`.

`reel-rejection.awp.yaml` describes what a rejection starts: a first step chooses between the whole pipeline and the
short way that only speaks the wrongly pronounced sentences again (`gate.py video ... --sound-only`). Its steps run
by condition (`when`).

`skill-of-the-week.awp.yaml` describes the recipe behind the weekly skill suggestion: facts checked by a program first, the
model judges only what a program cannot, the owner chooses.

## The gates

In Reel Studio the gates block nothing: the video is always finished, their findings are listed in the owner's review
(before that, the script gate's findings get two automatic rewrites). Only a gate that could not run stops a video.
The exit codes below are what `gate.py` itself returns.

`scripts/gate.py` exits with 0 (passed), 1 (failed) or 2 (could not run). Anything but 0 stops the run and the report
says why.

| | Gate 1, script | Gate 2, finished video |
| --- | --- | --- |
| Checked by code | a source link per claim; every model name and spoken number appears in a claim; first sentence short with a keyword; length in target | 1080x1920, 30 fps, sound, -14 LUFS; colours equal the theme; Whisper hears every scene without a wrong word; top, bottom and sides free |
| Checked by a second model (Codex CLI, else Claude Sonnet) | opens the sources: unsupported, invented or misleading claims; the hook | one still per scene: captions readable, nothing cut off, picture fits the sentence |

Without the second model a gate fails. `--self-review` lets it pass and writes "SELF-CHECK ONLY" into the report.
`awp/heard-aliases.json` lists spellings Whisper uses for names (per language, `{"Qwen": ["Quen"]}`). Every use is
listed in the report. Add one only for a name, and tell the owner to listen to it.

## Run it

```bash
python3 scripts/gate.py script draft.json --report audit/gate1.json
scripts/render.sh <episode> [voice]
.tts/kokoro/bin/python scripts/gate.py video <episode> <voice> --report audit/gate2.json
```

`draft.json`: `{"episodes": {"de": [scene], "en": [scene]}, "claims": [{"claim", "source"}], "captions": {}, "target": [60, 115]}`.
Write a run report next to the gate reports: steps, times, model per step, gate results.

## Instructions of the agents

`agents/<id>.md` holds the rules of each agent and says how notes of the owner become rules. The studio puts the files of router,
researcher, author, reviewer (its own fact check), storyboard and viewer into their prompts. The second model in
`gate.py` still has its own short prompt. That a model gets a rule does not prove that it follows it.

## Enforced by the studio, not by the gates

| | Where | Limit |
| --- | --- | --- |
| Wrong scenes are spoken again with another seed, twice at most | studio `render` | only if Whisper is the only failure |
| Release order per series and channel, 2 in-between videos a day | studio `flow.mjs` | posts made outside the studio are unknown to it |
| Rejecting needs a note; notes reach later writers | studio | the writer is asked to follow them, nothing proves it did |
| Voices and theme equal for all series | gate 2 (theme), voice settings | |

## What the manifest cannot do

- No AWP runtime runs it. It describes; the code above and the caller enforce.
- Command steps must run isolated to be conformant (spec 5.6.2). Here they run on the host, so no conformance is claimed.
- No cost limit is set: the studio records what each job took and shows it per video, nothing is stopped by it.
- `maxRetries` has the documented default 0, but the schema rejects writing 0.
- "Do not take the graphics card from a VM or a game" is not expressible; `local/gpu-run.sh` enforces it.
- An approval step says who decides. It cannot make sure that the approver listened to the video.
