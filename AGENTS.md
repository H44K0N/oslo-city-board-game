# AGENTS.md

Rules for any AI coding assistant (Claude Code, Cursor, Copilot, Codex, Gemini CLI, Windsurf, Aider, and others) and for the humans driving them. This is the single source of truth: tool-specific files (`CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/`, `.windsurf/rules/`, `.aider.conf.yml`) only point here. Change rules here, never in those files.

## The project

Slumlord Oslo: a crude browser board game for 4 to 7 friends. Players buy Oslo streets from Brugata (gutter) to Barcode (glass towers). Landing on someone's street plays a short cutscene for that street, then a hard 4 to 8 second minigame; win it and you skip the rent. A robot narrator heckles every move. The humor is deliberately crude; keep new content in the same voice.

`README.md` has the rules, the code map and the "Changing things" recipes. Read it before changing code.

## Stack (do not change without asking Haakon)

- Plain static HTML, CSS and JavaScript. **No build step, no bundler, no framework, no npm, no `package.json`, no TypeScript.**
- Scripts are classic `<script>` tags loaded in order in `index.html` and share globals. Do not convert them to ES modules.
- Multiplayer is peer-to-peer through PeerJS (`js/peerjs.min.js`, vendored). Never edit vendored or generated files: `js/peerjs.min.js` and `js/mespeak.bundle.js` (eSpeak, built from the `mespeak` npm package; the robot voice runs it in `js/tts-worker.js`). There is no server. The host's browser runs all rules in `js/engine.js`; other players only send actions and render state.
- The game must stay fast: target 60 fps on a mid-range laptop and phone. No large new libraries.

## Where things go

| Change | File |
| --- | --- |
| Board, prices, street content, cards, balance numbers | `js/data.js` |
| Game rules, turns, rent, bots | `js/engine.js` (host only) |
| Narrator lines and triggers, voice backends | `js/narrator.js` (robot voice worker: `js/tts-worker.js`) |
| Cutscenes and minigames | `js/scenes.js` |
| Networking | `js/net.js` |
| Lobby, UI, rendering | `js/app.js`, `index.html` |
| Character art | `assets/characters/<character>_normal.png`, `<character>_angry.png` |
| Street backgrounds | `assets/backgrounds/<street-slug>.png`, 16:9 |
| Repo checks | `tools/check.mjs` |

Asset rules: PNG only (a real PNG, not a renamed JPG), lowercase names, characters use underscores (`frogner_lady`), street slugs use dashes (`thorvald-meyers`), characters have a transparent background, keep each file under 1.5 MB. The street slugs and the street-to-character mapping are in `SCENES` in `js/data.js`. Missing art falls back to placeholders, so art can land one file at a time.

## Run and check

- Run: `python3 -m http.server 8000` in the repo root, open `http://localhost:8000`. Any static server works.
- Test multiplayer alone: open `http://localhost:8000/?local=1` in several tabs, or press **+ Add bot** in the lobby.
- Check: `node tools/check.mjs` (Node 18+, no install). It parses every JS file and validates content and asset names. CI runs the same thing on every pull request. It must pass.
- There are no unit tests. After a change, play the part you changed in the browser and say in the PR what you tried.

## Rules for AI assistants

1. Read `README.md` and the files you will touch before editing. Follow the existing style: `'use strict'`, 2 spaces, single quotes, small functions, no new dependencies.
2. Keep changes small and on one topic. Don't reformat, rename or "clean up" code you were not asked to touch: several people work in parallel and drive-by edits cause merge conflicts.
3. Game rules only change in `js/engine.js` on the host. Never trust a value sent by a non-host player; validate actions there.
4. Content goes in data (`SCENES`, `LINES`, `BALANCE`), not hard-coded in logic.
5. Never put API keys or secrets in the repo or in page code (this includes ElevenLabs). See the README section "Swapping in ElevenLabs".
6. Never edit `js/peerjs.min.js`, `js/mespeak.bundle.js` or anything under `assets/` unless the task is about that file.
7. Run `node tools/check.mjs` before you finish. If you added a rule or a convention, write it into this file in the same PR.
8. Don't push to `main`. Work on a branch and open a pull request (see below).

## Working together

- Branches: `<your-name>/<short-topic>`, for example `ola/gronland-cutscene`. One topic per branch.
- Before starting, check open issues and pull requests so two people (or two AIs) don't build the same thing. Claim an issue by assigning yourself or commenting.
- Pull `main` before you start and again before you open the PR. Keep PRs small enough to review in five minutes.
- Fill in the PR template, including which AI tool you used. A human reads every diff before merging.
- Hot files: `js/data.js` and `js/engine.js` are edited by almost everyone. Add new entries at the end of a list rather than reordering, so merges stay clean.

More: `CONTRIBUTING.md` for first-time setup, `docs/ai/` for prompts and AI workflow tips.
