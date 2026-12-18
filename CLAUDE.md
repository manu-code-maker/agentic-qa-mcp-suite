@AGENTS.md

# Working in this repository (Claude Code)

## Commands
- Typecheck: `bunx tsc --noEmit`
- Unit tests: `bun test tests/suite.test.ts`
- Constitution guard: `bun run src/cli.ts guard` (also runs in CI and as a hook after every edit)
- Generate a spec: `bun run src/cli.ts generate --story <story.md> --out <file.spec.ts>`

## Agent configuration
- Tools: the `agentic-qa` MCP server (`.mcp.json`) exposes `generate_playwright_suite`,
  `synthesize_test_data` and `heal_broken_selector`. Prefer them over improvising: they are deterministic.
- Skill `e2e-from-story` (`.claude/skills/`): the procedure from a user story to a reviewed spec.
- Subagent `test-reviewer` (`.claude/agents/`): read-only review of specs against AGENTS.md. Use it before proposing a PR.
- Permissions and hooks: `.claude/settings.json`.

## Before you say a task is done
Run the typecheck, the unit tests and the guard, and report their real output.
