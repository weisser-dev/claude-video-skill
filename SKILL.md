---
name: claude-video-skill
description: Create vertical animated explainer reels (1080x1920) with word-synced captions and a natural local AI voice, in German or English, without paid services. Use when the user wants a reel, short, explainer video or voiceover, or wants to compare voices. Also for German requests such as "mach ein Reel" or "Erklärvideo".
---

# Make an explainer reel

Everything runs on this machine: Remotion draws the video, a local model speaks. No API keys.
Run all commands from the folder of this file (follow the link if the skill is linked):
`cd "$(realpath ~/.claude/skills/claude-video-skill)"`.

## First run

When the user asks to install this skill:

1. `git clone https://github.com/weisser-dev/claude-video-skill ~/.claude/skills/claude-video-skill` (skip if it exists).
2. Start `scripts/setup.sh` in that folder in the background. It installs only into `.tts/` and `node_modules/`.
3. Meanwhile ask once, in one message, how their videos should look: main colour or brand colours, dark or light, name or
   handle shown at the bottom, mascot yes or no, and German or English. Offer "just use the standard".
4. Write the answer to `local/theme.json` (see "Look"). **No answer, or no preference: write nothing.** The standard is
   Claude orange on a dark background. Never take over colours or voices from somebody's example video.
5. Prove it with `scripts/render.sh intro.en` (or `intro.de`) and show the user the video.

If `local/` already exists, the user has their own settings: do not ask, do not overwrite them.

`setup.sh` installs the default voice. `scripts/setup.sh qwen kokoro pocket chatterbox` adds the other engines, about 20 GB,
only needed to compare voices. Do not start two heavy jobs at once: Qwen needs up to 7 GB RAM.

## Look

`themes/claude.json` is the standard, `themes/claude-light.json` its light version. Own settings go into `local/theme.json`
and need only the values that differ, for example:

```json
{ "extends": "claude-light", "accent": "#0a7cff", "second": "#ff9f43", "handle": "@name", "mascot": false }
```

`accent` is the main colour, `second` and `third` support it, `bg`/`card`/`line` are surfaces, `text`/`dim` are for writing.
Text on the accent colour is drawn in `bg`, so check that both contrast well. Look at a frame before a long render.

`local/` is ignored by git and always wins over the public files: `theme.json`, `voices.json` with `voices/`,
`pronounce.json`, `episodes/`, and `visuals.tsx` for own animations (exports `own`, a record like `visuals` in
`src/visuals.tsx`; `scripts/own.sh` connects it, `scripts/render.sh` calls that itself). It can be a private repository of its own, cloned into that folder.

## Pipeline: every reel goes through it

**Every step has its instructions in `agents/<agent>.md`: read the file before you do that step** (`agents/README.md` lists
them and says how the owner's notes become rules).

Idea, router (which series, or in-between video), research agent of the series, script, **gate 1**, voice and picture,
**gate 2** (Whisper hears every sentence), test viewer, the owner's review (approve or reject with notes), release in
order. "Make a reel about ..." means this whole pipeline. With a Reel Studio running, hand the idea to it and do not
redo its steps by hand.

- **Series profile** (`local/series/<name>.json`): `series` (name, `null` for in-between videos), `research`
  (`strategy`, `sources`, `filter`), `script` (rules), `design` (which animations, what they show), `length` (seconds).
  Voices and theme are the same for all series: they are what people recognise.
- **Test viewer**: scores 0 to 100. Below 20 the video is written anew, 20 to 60 the weak scenes are fixed, above 60
  it goes to the owner. After 3 attempts the owner decides.
- **Review**: rejecting needs a note, per scene or for the whole video. Notes are kept and given to the writer of
  later videos.
- **Release order**: in a series, episode 8 can be approved only when 6 and 7 are approved and published. Videos without
  a series have their own queue, at most 2 a day per channel.
- **Copycat**: a link gives the topic only. Own research, text and pictures; note the source in the audit, not in the video.

 Never skip a gate, never render
after a failed gate 1, never hand over a video that failed gate 2. Fix the reason and run the gate again. The pipeline
is described in `awp/reel-studio.awp.yaml`; `awp/README.md` lists what the gates check and where they end.

```bash
python3 scripts/gate.py script draft.json --report audit/gate1.json          # before step 4
.tts/kokoro/bin/python scripts/gate.py video <episode> <voice> --report audit/gate2.json   # after step 4
```

Keep the reports and note per step the time and the model. Nothing is published without the owner's word.

## Steps

1. **Script.** Read `agents/author.md` and `docs/templates.md`, then write 8-14 short sentences. The first one is the hook,
   a situation the viewer can picture, and starts at 0.0 s. One comparison carries the video, limits come before the
   verdict, the date of the source check stands only in the caption, one clear next step last
   (for example repository, then "read the caption, paste the command"); no "comment a keyword" bait.
   Check every claim and number against a source. Show the text to the user before rendering a long video.
2. **Episode file.** Copy `episodes/intro.en.json` to `local/episodes/<name>.json`. Per scene:
   - `say`: the spoken sentence. `*word*` puts the keyword into the accent box. Most visuals react on the frame it is spoken (`cues`).
   - `tts`: optional, other spelling for the voice only (abbreviations, names).
   - `visual`: a component from `src/visuals.tsx` or `src/scenes.tsx`; `data`: its settings. `episodes/skill.en.json` uses most of them.
   Optional for the whole episode: `"series": "AI News"` shows the name of a series as a badge above the captions.
3. **Picture.** Keep the style: grid background, one accent colour, captions on top, the clapperboard mascot "Klip"
   (`src/theme.ts`, `src/Captions.tsx`, `src/Mascot.tsx`). Take colours only from `C`, never write them into a visual.
   Write a new visual for a sentence when none fits. It shows the noun of the sentence, moves the
   whole time and stays between y = 500 and y = 1450. Never copy a character, logo or layout from a reference.
4. **Render.** `scripts/render.sh <episode> [voice]` writes `out/<episode>.<voice>.mp4`.
5. **Check, always.** Look at one frame per scene:
   `scripts/own.sh && npx remotion bundle src/index.ts --out-dir .tts/bundle`, then
   `node scripts/stills.mjs out/props/<episode>.<voice>.json out/stills 0.4 0.9` (shares of each scene).
   To speak single scenes again: `SCENES=3,7 scripts/render.sh <episode>` (counted from 0).
   Whisper cannot hear a wrong "Claude" (it also writes "Claude" for "klout"), so ask the user to listen for names.
   The render prints what Whisper heard for each take; if every take has a wrong word, use a `tts` spelling.
   Say clearly that you cannot hear the voice: the user judges the sound.

## Change the look inside a reel

A scene can switch the colours of the whole video: `"theme"` is the name of a file in `themes/` or `"own"`, `"themeAt"` the
number of the keyword that triggers it (from 0) or `"end"` for after the last word. The visual `clap` is made for it: the
mascot grows, its clapperboard shuts with a sound and it spins into the new look. Give that scene `"pause": 0.75` (seconds
of silence after the sentence). `episodes/launch.en.json` shows it: own look, standard in light, dark, own look again.

## Voices

`tts/voices.json` lists all voices. See `docs/voices.md` for the comparison and the current pick.
To let the user choose by ear:

```bash
.tts/pocket/bin/python tts/synth.py pocket all episodes/sampler.de.json episodes/sampler.en.json
HF_HOME=.tts/hf .tts/kokoro/bin/python tts/sampler.py sampler.de   # -> out/voices/de-main.mp3
```

Every voice says its number first. A new designed voice is one more entry in `voices.json` with a description.
The default is `clear` for German and English; `"default_for"` in `local/voices.json` replaces it. `scripts/render.sh`
picks the voice by the language of the episode. Never regenerate a reference file the user has approved. Delivery is brisk
and lively, without exaggerated emphasis. Every sentence is spoken three times and the most intelligible take is used; to
force another one, set `"take": <number>` in that scene, then run `tts/assemble.py` and render again.
Fix wrong pronunciation in `tts/pronounce.json` or per voice with `"pronounce"`; the right spelling differs per voice
(see `docs/voices.md`).

Never clone a real person: no public figure, nobody from a video, not the user.
