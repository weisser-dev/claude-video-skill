# Instructions of the pipeline agents

One file per agent of `awp/reel-studio.awp.yaml`. This is the only place for rules of craft: the manifest points here,
the Reel Studio puts the file into the prompt of the agent, and a person or agent working by hand reads it too.
Rules of one series are in `local/series/<name>.json`, formats (JSON shapes, animations) in the code that calls the agent.

| File | Step | Does |
| --- | --- | --- |
| `router.md` | route | sorts an idea into a series |
| `researcher.md` | research | finds facts with opened sources |
| `author.md` | script | writes the script |
| `reviewer.md` | check-script | checks the facts, changes only what is wrong |
| `storyboard.md` | between script and render | checks the picture of every sentence |
| `animator.md` | between script and render | draws new scenes for single sentences |
| `viewer.md` | test-viewer | watches the finished video like a stranger |

## How they learn

1. The owner says what is wrong with a video. The studio keeps the note and gives it to the author of later videos.
2. Ask what the note means for the next video about another topic. If it holds there too, it becomes a rule here, with
   the reason, in the file of the agent that could have prevented it. If not, it belongs to the series or stays a note.
3. Change or remove the old rule it contradicts. Never keep both. Keep every file short enough to be followed.
4. If the viewer had not noticed the problem, the viewer gets a rule as well.
