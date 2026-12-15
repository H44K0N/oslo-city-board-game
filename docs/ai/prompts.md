# Starter prompts

Copy one, fill in the brackets, and give it to your AI tool. They work with any assistant because the real rules come from `AGENTS.md`.

## Any task

> Read AGENTS.md and README.md. Follow "Not stepping on each other": run `node tools/status.mjs`, tell me if anyone is already on this or on the same files, then create the branch `[your-name]/[topic]` and open a draft pull request before writing code. The task: [describe the result you want]. Keep the change small, touch only the files you need, run `node tools/check.mjs`, and tell me how to try it in the browser.

## New narrator lines

> Read AGENTS.md. Add [5] new lines to `LINES.[key]` in js/narrator.js in the same crude voice as the existing ones. Use the placeholders `{p}` `{o}` `{s}` `{a}` `{n}` `{g}` the same way. Don't change any other list.

## New narrator trigger

> Read AGENTS.md and the "Changing things" section of README.md. Make the narrator react when [event, e.g. a player goes bankrupt within 3 turns of buying something]. Detect it in js/engine.js on the host, add a new key to `LINES` with [5] lines, and pick a sensible priority.

## Rework a street cutscene

> Read AGENTS.md. Rewrite the cutscene for [street slug] in `SCENES` in js/data.js: [your idea]. Keep the same character unless I say otherwise. Keep it to 2 or 3 short lines.

## New minigame type

> Read AGENTS.md and the "New minigame type" recipe in README.md. Add a minigame type called `[name]` to `MINIGAMES` in js/scenes.js: [how it plays]. It must last 4 to 8 seconds, scale with difficulty `d` from 0 to 1, be genuinely hard at d = 1, work with mouse, touch and keyboard, and call `done(true|false)` exactly once. Then use it for [street slug] in `SCENES`.

## Fix a bug

> Read AGENTS.md. Bug: [what happened], expected [what should happen], steps: [steps]. Find the cause before changing anything, explain it to me in two sentences, then make the smallest fix.

## Review someone's pull request

> Read AGENTS.md. Review the diff of this branch against main: `git diff main...HEAD`. Look for broken rules, code that lets a non-host player cheat, performance problems, merge-conflict-prone edits and anything that breaks the rules in AGENTS.md. List problems only, most serious first.
