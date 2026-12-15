# AGENTS.md

Rules for any AI coding assistant (Claude Code, Cursor, Copilot, Codex, Gemini CLI, Windsurf, Aider, and others) and for the humans driving them. This is the single source of truth: tool-specific files (`CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/`, `.windsurf/rules/`, `.aider.conf.yml`) only point here. Change rules here, never in those files.

## The project

Slumlord Oslo: a crude browser board game for 4 to 7 friends, played on desktop. Players walk a 28-space cinematic Oslo city board with a moving camera and buy streets from Brugata (gutter) to Barcode (glass towers). Landing on someone's street plays a short cutscene for that street, then a hard 4 to 8 second minigame; win it and you skip the rent. Due-Dag, a talking pigeon narrator picked by the host and voiced locally on each computer, heckles every move. The humor is deliberately crude; keep new content in the same voice.

`README.md` has the rules, the code map and the "Changing things" recipes. Read it before changing code.

## Stack (do not change without asking Haakon)

- Plain static HTML, CSS and JavaScript. **No build step, no bundler, no framework, no npm, no `package.json`, no TypeScript.**
- Scripts are classic `<script>` tags loaded in order in `index.html` and share globals. Do not convert them to ES modules. Each local script and `oslo.css` has a cache-busting `?v=N`; when you change any of them, bump `N` on **all** of them in `index.html` so players don't run a mix of old and new files.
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
| Lobby, HUD, controls, presentation | `js/app.js`, `oslo.css`, `index.html` |
| Camera, routes, the 28-space city | `js/director.js`, `js/city.js` (local only, never affects rules) |
| Player puppets, scenery, the pigeon narrator Due-Dag, sound effects | `js/actors.js`, `js/props.js`, `js/dag.js`, `js/foley.js` |
| Room membership, seat keys, host save/resume | `js/session.js` |
| Current state of the game and known limits | `STATUS.md` (update it when you change what works) |
| Character art | `assets/characters/<character>_normal.png`, `<character>_angry.png` |
| Street backgrounds | `assets/backgrounds/<street-slug>.png`, 16:9 |
| Experiments that are not part of the game yet | `prototypes/<name>/`, self-contained, own README |
| Repo checks | `tools/check.mjs`, `tools/status.mjs` |

Asset rules: PNG only (a real PNG, not a renamed JPG), lowercase names, characters use underscores (`frogner_lady`), street slugs use dashes (`thorvald-meyers`), characters have a transparent background, keep each file under 1.5 MB. The street slugs and the street-to-character mapping are in `SCENES` in `js/data.js`. Missing art falls back to placeholders, so art can land one file at a time.

## Run and check

- Run: `python3 -m http.server 8000` in the repo root, open `http://localhost:8000`. Any static server works.
- Test multiplayer alone: open `http://localhost:8000/?local=1` in several tabs, or press **+ Add bot** in the lobby.
- Check: `node tools/check.mjs` (Node 18+, no install). It parses every JS file and validates content and asset names. CI runs the same thing on every pull request. It must pass.
- There are no unit tests. After a change, play the part you changed in the browser and say in the PR what you tried.

## Rules for AI assistants

1. Read `README.md`, `STATUS.md` and the files you will touch before editing. Match the style of the file you are editing (some files are compact, some spaced out; don't reformat either way). No new dependencies.
2. Keep changes small and on one topic. Don't reformat, rename or "clean up" code you were not asked to touch: several people work in parallel and drive-by edits cause merge conflicts.
3. Game rules only change in `js/engine.js` on the host. Never trust a value sent by a non-host player; validate actions there. Camera, animation and sound (`director.js`, `city.js`, `actors.js`, `props.js`, `foley.js`) are local to each player and must never change game state.
4. Content goes in data (`SCENES`, `LINES`, `BALANCE`), not hard-coded in logic.
5. Never put API keys or secrets in the repo or in page code (this includes ElevenLabs). A cloud voice must go through a small proxy that holds the key; `ElevenLabsVoice` in `js/narrator.js` is the stub for that.
6. Never edit `js/peerjs.min.js`, `js/mespeak.bundle.js` or anything under `assets/` unless the task is about that file.
7. Run `node tools/check.mjs` before you finish. If you added a rule or a convention, write it into this file in the same PR.
8. Don't push to `main`. Follow "Not stepping on each other" below for every task.

## Not stepping on each other

Several people, each with their own AI tool on their own machine, work here at the same time. The AIs cannot see each other, so all coordination goes through GitHub. Follow these steps for every task, whatever tool you are.

1. **Look first.** `git switch main && git pull`, then `node tools/status.mjs <files you expect to touch>`. It lists every unmerged branch, who is on it, how fresh it is and which files it changes, and marks overlap with `!!`. Also skim the open pull requests and issues on GitHub. If someone is already doing your task, stop and tell your human.
2. **Claim it within minutes.** Create a branch `<your-name>/<short-topic>` (human's name, not the AI's: `ola/gronland-cutscene`). Make a first small commit, push it, and open a **draft pull request** at once, using the template. Fill in "Claim": the goal and the files you plan to touch. The draft PR is the lock: everyone else's `tools/status.mjs` and the Overlap bot now see you. If there is an issue for the task, assign yourself and link it.
3. **Stay visible.** Push at least every 30 minutes while working. A branch with no commits for 3 days counts as abandoned; ask on its PR before taking it over.
4. **Stay current.** Merge `main` into your branch (`git merge origin/main`) before each push and whenever `tools/status.mjs` says you are behind. Never rebase or force-push a branch someone else has pushed to.
5. **Stay in your lane.** Only touch the files you claimed. Need another file that an active branch is changing? Make the smallest edit possible, in a different part of the file, and mention it on both PRs.
6. **Hot files** (`js/data.js`, `js/engine.js`, `js/narrator.js`, `js/app.js`, `index.html`, plus the `?v=` numbers): add new entries at the end of a list or object, never reorder, reformat or rename existing ones. Put new functions at the end of the relevant section.
7. **Finish fast.** Keep a PR small enough to review in five minutes and to merge the same day. Mark it "Ready for review" when done. If the Overlap bot comments, read it: the PR that is ready first merges first, the other merges `main` and resolves conflicts.
8. **Nobody pushes to `main`**, humans and AIs alike. Everything lands through a pull request with a green Check. You may merge your own PR when it only adds new files (art, a new `prototypes/` folder). If it changes existing files, get a review from someone else first.
9. **No big files.** Keep every file under 5 MB and images under 1.5 MB. Don't commit zips, videos or source bundles: they bloat every clone forever. Put them in a GitHub release or a shared drive and link them.
10. **Rules change through PRs too.** If you learn something every agent should know, add it to this file in your PR.

More: `CONTRIBUTING.md` for first-time setup, `docs/ai/` for prompts and AI workflow tips.
