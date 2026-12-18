# 🏛️ Agentic QA Constitution: Playwright Enterprise Framework

Rules and architectural constraints for any AI coding agent working in this repository.
Rules marked **[guard]** are checked automatically by `bun run src/cli.ts guard` on every `*.spec.ts`:
in CI (the build fails) and, for Claude Code, in a hook after every edit (the agent gets the violation back).
The other rules need judgement and are enforced in code review, by a person or by the read-only
`test-reviewer` subagent.

---

## 1. Core Principles (MUST)

### 1.1 Dependency Injection & Imports
- **[guard]** **Never import `test` or `expect` from `@playwright/test` directly in test specs.**
- Always import `test` and `expect` from `src/fixtures/test-options`:
  ```typescript
  import { test, expect } from '../../src/fixtures/test-options.js';
  ```
- All Page Objects, API clients, and auth contexts must be injected as test fixtures (`test.extend`), never instantiated manually with `new MyPage(page)` inside test bodies or hooks. **[guard]** for Page Objects.

### 1.2 Locator Strategy (Strict Accessibility Hierarchy)
Locators must follow Playwright's user-centric accessibility hierarchy:
1. `page.getByRole('button' | 'textbox' | 'link' | 'heading', { name: /.../i })`
2. `page.getByLabel('...')`
3. `page.getByPlaceholder('...')`
4. `page.getByText('...', { exact: true })`
5. `page.getByTestId('...')` (Permitted when semantic accessibility attributes are unavailable).

### 1.3 Asynchronous Web-First Assertions
- Always use auto-retrying web-first assertions:
  ```typescript
  await expect(pageObject.submitButton).toBeVisible();
  await expect(pageObject.statusMessage).toHaveText(/confirmado/i);
  ```
- **[guard]** **Never use hard-coded sleeps**: `page.waitForTimeout()` is strictly prohibited.
- Prefer `waitForLoadState('domcontentloaded')` over `networkidle` to prevent hanging on long-polling endpoints.

### 1.4 API Contracts & Type Safety (Zero 'any')
- Every API endpoint test must validate response payloads against strict Zod schemas located in `src/api/schemas/`.
- Schemas must use `z.strictObject()` to reject unannounced payload changes.
- Validation assertion must strictly be:
  ```typescript
  expect(MyResponseSchema.parse(responseBody)).toBeTruthy();
  ```
- Do not use TypeScript `any`. Derive static types directly from Zod:
  ```typescript
  export type MyResponse = z.infer<typeof MyResponseSchema>;
  ```

### 1.5 Test Structuring & Separation of Concerns
- Wrap logical phases of a test in `test.step('Given/When/Then ...')` blocks.
- **[guard]** **Page Objects contain only element locators and action methods; they NEVER contain assertions (`expect`).** Assertions belong strictly in the test specification.
- A test that alters persistent state must revert it in `test.afterEach` or via an API cleanup teardown.

---

## 2. Best Practices (SHOULD)

- **Test Data Strategy**: Happy-path and form data should be generated on-demand using Faker factories (`src/test-data/factories/`). Negative/boundary test cases must use curated sets from `src/test-data/static/`.
- **Hybrid Test Flow**: If a test requires preconditions (e.g., an authenticated user with items in the cart), execute the setup via API fixtures in 100ms instead of clicking through the UI. Reserve UI execution for the actual feature under test.
- **Tags & Metadata**: Tag tests explicitly (`@smoke`, `@regression`, `@api`, `@critical`) to allow selective shard execution in CI/CD.
- **Selector Caching**: `SelfHealer` stores resolved locators in `src/agentic/cache/locator-cache.json` (created at runtime, git-ignored) for deterministic replay. Never commit hand-written entries.

---

## 3. Strict Prohibitions (WON'T)

- **[guard] NO XPath**: `page.locator('//xpath')` is strictly rejected.
- **NO Raw CSS Class Selectors**: Never bind to fragile styling classes (`.btn-primary-v2`, `div > div > span`). **[guard]** for class selectors; deep structural paths are checked in review.
- **[guard] NO `waitForTimeout()`**: a spec with an arbitrary timeout fails the guard, so CI fails.
- **NO Hardcoded Credentials**: Passwords, tokens, and base URLs must be resolved from `process.env`. **[guard]** for literal `password` / `token` / `secret` assignments; base URLs are checked in review.
- **NO Unskipped Broken Tests**: Never loosen a Zod contract or remove an assertion to make a failing test pass. If backend contracts differ, flag with `test.fixme()` and document the discrepancy.

---

## 4. Agent Configuration (Claude Code)

| File | Role |
|------|------|
| `AGENTS.md` | This constitution: the rules, read by any coding agent. |
| `CLAUDE.md` | Imports this file and adds the commands that verify a change. |
| `.mcp.json` | Connects the `agentic-qa` MCP server (deterministic tools: generate, synthesize, heal). |
| `.claude/skills/e2e-from-story/` | Procedure: user story → generated skeleton → complete `UNMAPPED` clauses → verify → review. |
| `.claude/agents/test-reviewer.md` | Read-only reviewer (`Read, Grep, Glob`): checks specs against this file and cannot edit them. |
| `.claude/settings.json` | Permissions (allow the checks, ask before push or rule changes, deny `.env`) and the guard hook. |
| `src/guard/agents-guard.ts` | The guard: the machine-verifiable rules of this file, as code. |

Written rules guide the agent; the guard, the permissions and CI enforce them. Anything critical belongs to the second group.
