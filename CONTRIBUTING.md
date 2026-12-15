# Contributing

Welcome. You can work on this with whatever AI assistant you already pay for. Everything it needs to know is in [AGENTS.md](AGENTS.md), and every common tool picks that file up automatically.

## First-time setup (10 minutes)

1. Ask Haakon to add you as a collaborator on the GitHub repo.
2. Install [Git](https://git-scm.com/downloads) and [Node.js](https://nodejs.org) 18 or newer (Node is only used for the check script). Python 3 is handy for the local server.
3. Clone and run:
   ```sh
   git clone https://github.com/H44K0N/oslo-city-board-game.git
   cd oslo-city-board-game
   python3 -m http.server 8000
   ```
   Open http://localhost:8000. Press **+ Add bot** a few times to play alone, or open http://localhost:8000/?local=1 in several tabs.
4. Open the folder in your AI tool. Nothing else to install.

## Which AI tool reads what

| Tool | Reads |
| --- | --- |
| Claude Code | `CLAUDE.md` (imports `AGENTS.md`) |
| OpenAI Codex, Jules, Zed, Amp, Cursor, Copilot coding agent | `AGENTS.md` directly |
| Cursor | also `.cursor/rules/project.mdc` |
| GitHub Copilot (VS Code chat) | `.github/copilot-instructions.md` |
| Gemini CLI | `.gemini/settings.json` makes it load `AGENTS.md` |
| Windsurf | `.windsurf/rules/project.md` |
| Aider | `.aider.conf.yml` loads `AGENTS.md` |
| Anything else (ChatGPT, web chats) | paste `AGENTS.md` in at the start |

If your tool is missing, add a tiny pointer file that says "follow AGENTS.md", the same way the others do.

## The loop

1. Pick or open an issue (templates: Task, Bug, Content idea). Assign yourself.
2. `git switch main && git pull`, then `node tools/status.mjs` to see who is working on what.
3. `git switch -c <your-name>/<topic>`, push a first commit and open a **draft** pull request right away. That is your claim.
4. Ask your AI to do the work. Good starting prompts are in [docs/ai/prompts.md](docs/ai/prompts.md). Your AI knows the coordination rules from AGENTS.md.
5. Play it in the browser. Run `node tools/check.mjs`.
6. Read the diff yourself (`git diff main...`). Push, and mark the pull request ready for review.
7. Someone else reviews and merges. CI must be green.

## Just adding art

No code needed. Name the file correctly and drop it in:

- Characters: `assets/characters/<character>_normal.png` and `<character>_angry.png`, transparent background.
- Backgrounds: `assets/backgrounds/<street-slug>.png`, 16:9 (for example 1920x1080).
- Street slugs: `brugata`, `vaterland`, `gronland`, `toyen`, `storgata`, `torggata`, `thorvald-meyers`, `markveien`, `st-hanshaugen`, `bislett`, `majorstuen`, `frogner`, `karl-johan`, `aker-brygge`, `tjuvholmen`, `barcode`.
- PNG only, lowercase, under 1.5 MB each.

You can upload them straight from the GitHub website (**Add file > Upload files** inside the right folder, then choose "Create a new branch" and open a pull request). The check will tell you if a name is wrong.
