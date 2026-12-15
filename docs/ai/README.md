# Working with AI on this repo

- The rules every assistant follows are in [AGENTS.md](../../AGENTS.md). Tool-specific files only point there, so all tools behave the same.
- Prompts that work well: [prompts.md](prompts.md).
- Tips:
  - Start a fresh AI session per task. Long sessions drift.
  - Ask the AI to explain its plan before it edits a lot of code.
  - Always read the diff yourself before you commit. You are responsible for what you push, not the AI.
  - If the AI keeps making the same mistake, add a rule to AGENTS.md in your PR so it doesn't happen to anyone else.
  - Don't paste API keys into chats or code.
