# 🤖 Agentic QA & MCP Suite

<p align="center">
  <img src="https://img.shields.io/badge/Language-TypeScript%205-blue?style=for-the-badge&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Testing-Playwright%20E2E-45ba4b?style=for-the-badge&logo=playwright" alt="Playwright" />
  <img src="https://img.shields.io/badge/Protocol-Model%20Context%20Protocol%20(MCP)-8a2be2?style=for-the-badge" alt="MCP" />
  <a href="https://github.com/manu-code-maker/agentic-qa-mcp-suite/actions/workflows/ci.yml"><img src="https://github.com/manu-code-maker/agentic-qa-mcp-suite/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="License" />
</p>

> **Deterministic QA toolkit for AI coding agents.** It exposes test generation, synthetic data and locator healing as **Model Context Protocol (MCP)** tools that an LLM agent (e.g. Claude Code) can call. The generators themselves are rule/template-based: they contain no LLM calls, which keeps their output reproducible and free.

---

## 💡 The Paradigm Shift: Traditional QA vs. Agentic QA

Traditional test automation requires manual authoring of boilerplate test cases, constant locator maintenance due to brittle DOM mutations, and fragile test data that depletes databases in CI/CD. **Agentic QA** bridges functional specifications directly with automated execution through AI reasoning:

| Dimension | Traditional Test Automation | Agentic QA & MCP Suite |
|---|---|---|
| **Test Case Authoring** | Days of manual script writing | Seconds: generated directly from Markdown User Stories (Gherkin-style scenarios) |
| **Locators & Flakiness** | Brittle CSS/XPath prone to breaking | Self-healing via Accessibility Tree (ARIA Roles & Test IDs) |
| **Test Data Management** | Static CSVs or polluted staging DBs | Dynamic on-demand synthetic datasets with localization |
| **Tool Communication** | Siloed scripts and manual execution | Native MCP Server connection to AI agents (Claude Code, Cursor) |
| **Shift-Left Integration** | Executed late in staging environments | Embedded directly into Pull Request Quality Gates |

---

## 🏛️ Architecture & Workflow

```mermaid
flowchart TD
    subgraph Input["1. Specification & Requirements"]
        US["User Story Markdown<br/>(Gherkin Acceptance Criteria)"]
    end

    subgraph AgenticEngine["2. Agentic QA Core Engine"]
        Parser["Story Parser & Lexer"]
        Synth["Data Synthesizer<br/>(Localized Synthetic Data)"]
        Healer["Self-Healing Engine<br/>(Confidence Scoring)"]
        MCPServer["MCP Server<br/>(JSON-RPC 2.0 over stdio)"]
    end

    subgraph Output["3. Autonomous Delivery"]
        POM["Playwright Page Object Model"]
        Tests["Parametrized E2E Specs<br/>(@positive, @negative, @boundary)"]
        Report["Quality Gate Pass / Fail"]
    end

    US --> Parser
    Parser --> Synth
    Parser --> MCPServer
    Synth --> POM
    MCPServer <--> |Tools / JSON-RPC| Claude["Claude Code / AI Agent"]
    Claude --> Healer
    Parser --> POM
    POM --> Tests
    Tests --> Report
```

---

## 🌟 Core Modules

### 1. Specification-to-Playwright Generator
Converts Markdown user stories with Gherkin-style scenarios into Playwright TypeScript specs:
- Generates a **Page Object Model (POM)** class per story.
- Tags tests as `@positive`, `@negative` or `@boundary`.
- Maps `When`/`Then` clauses to real code with deterministic patterns (no LLM): `enters "X" into the <label> field`, `clicks the "Y" button`, `"exact message" is displayed`, `<name> button remains enabled`, `redirected to "/path"`.
- **Clauses that match no pattern are never faked**: they are emitted as `UNMAPPED` comments plus a Playwright annotation, and a scenario with no derivable assertion is marked `test.fixme` so it cannot pass vacuously. The CLI prints how many clauses were mapped.

### 2. Synthetic Data Synthesizer
Eliminates test failure caused by stale or depleted test accounts:
- Generates realistic customer profiles, addresses, tax IDs, and payment methods.
- Spanish (`es_ES`) data: Madrid addresses, Spanish phone formats and NIFs with a valid mod-23 control letter (other locales are not implemented yet).
- Generates dynamic e-commerce checkout baskets with subtotal, promotional discount calculation, and line item tracking.

### 3. Self-Healing Locator Engine
Recovers flaky or broken tests caused by DOM and CSS class changes:
- When a locator breaks, the engine analyzes element metadata (tag name, visible text, accessibility role, aria-label).
- Computes a **Confidence Score (0% – 100%)** across multiple healing strategies:
  1. **Test ID:** `page.getByTestId(...)` (98% confidence)
  2. **Accessibility Role:** `page.getByRole('button', { name: /.../i })` (94% confidence)
  3. **Label Match:** `page.getByLabel(...)` (89% confidence)
  4. **Exact Text:** `page.getByText(..., { exact: true })` (80% confidence)
  5. **Semantic Tag:** `page.locator('tag:has-text(...)')` (65% confidence)
- Resolved locators can be stored in a local **action cache** (`src/agentic/cache/locator-cache.json`, git-ignored; override the path with `AGENTIC_QA_CACHE`). A cache hit reuses the stored locator and its original score. It is **not** re-validated against the live page.

### 4. Model Context Protocol (MCP) Server
Allows any AI agent (Claude Code, Cursor, Antigravity) to call QA tools natively via standard JSON-RPC:
- `generate_playwright_suite`: Transforms requirements into full test suites.
- `synthesize_test_data`: Synthesizes on-demand test records.
- `heal_broken_selector`: Provides instant locator replacements to the AI agent during coding sessions.

---

## 🚀 Quick Start

### Prerequisites
- [Bun](https://bun.sh) 1.x (the CLI, MCP server and unit tests run on Bun)

### Installation
```bash
git clone https://github.com/manu-code-maker/agentic-qa-mcp-suite.git
cd agentic-qa-mcp-suite
bun install
```

### 1. Generate Playwright Suite from a User Story
```bash
bun run src/cli.ts generate \
  --story examples/specs/US-4021-checkout-discount.md \
  --out examples/generated-tests/checkout-discount.spec.ts
```

### 2. Synthesize Realistic Test Data
```bash
# Generate 3 realistic customer profiles in Spanish
bun run src/cli.ts synthesize --type customer --count 3 --locale es_ES

# Generate a checkout basket with coupon calculations
bun run src/cli.ts synthesize --type basket
```

### 3. Heal a Fragile Selector
```bash
bun run src/cli.ts heal \
  --selector "#checkout-btn-legacy-v1" \
  --tag button \
  --text "Finalizar Compra" \
  --testid "checkout-confirm"
```

Output:
```text
Found 4 resilient locator alternative(s):

Option 1: Confidence: 98% [Strategy: testid]
  👉 Code: page.getByTestId('checkout-confirm')
  💡 Reason: Explicit data-testid attribute guarantees isolation from styling and DOM layout changes.

Option 2: Confidence: 94% [Strategy: role]
  👉 Code: page.getByRole('button', { name: /Finalizar Compra/i })
  💡 Reason: Matches how assistive technologies and human users perceive the element.

Option 3: Confidence: 80% [Strategy: text]
  👉 Code: page.getByText('Finalizar Compra', { exact: true })
  💡 Reason: Direct textual match for static UI indicators and alerts.

Option 4: Confidence: 65% [Strategy: css-semantic]
  👉 Code: page.locator('button:has-text("Finalizar Compra")')
  💡 Reason: Scoped tag locator with text constraint fallback.
```

---

## 🔌 Connecting to Claude Code or Cursor via MCP

**Claude Code** picks it up from the project-scoped [`.mcp.json`](.mcp.json) when you open the repository (it asks you to approve the server the first time).

For other clients (Claude Desktop, Cursor), add it to their MCP settings with an absolute path:

```json
{
  "mcpServers": {
    "agentic-qa": {
      "command": "bun",
      "args": ["run", "/absolute/path/to/agentic-qa-mcp-suite/src/mcp/qa-mcp-server.ts"]
    }
  }
}
```

Now, inside Claude Code or Cursor, you can ask:
> *"Synthesize 5 customer profiles for our staging checkout test"*  
> *"Generate a Playwright test spec from this user story in clipboard"*  
> *"Heal this broken locator: div.checkout > button.primary"*

---

## 🧭 Agent Configuration (rules → tools → skills → guardrails)

The repository ships the configuration a coding agent needs to work in it safely, and it is reviewed like code:

| Layer | File | What it does |
|-------|------|--------------|
| Rules | [`AGENTS.md`](AGENTS.md), [`CLAUDE.md`](CLAUDE.md) | The constitution (MUST / SHOULD / WON'T) and the commands that verify a change. |
| Tools | [`.mcp.json`](.mcp.json) | The `agentic-qa` MCP server: deterministic generation, synthetic data and locator recommendations. |
| Skill | [`.claude/skills/e2e-from-story`](.claude/skills/e2e-from-story/SKILL.md) | The procedure from a user story to a reviewed spec: complete only what the generator flagged `UNMAPPED`. |
| Subagent | [`.claude/agents/test-reviewer.md`](.claude/agents/test-reviewer.md) | Read-only reviewer (`Read, Grep, Glob`): it reports findings and cannot "fix" a test into passing. |
| Guardrails | [`.claude/settings.json`](.claude/settings.json) | Permissions (`allow` the checks, `ask` before push or rule changes, `deny` `.env`) and a `PostToolUse` hook that runs the guard after every edit. |
| Enforcement | [`src/guard/agents-guard.ts`](src/guard/agents-guard.ts) | The machine-verifiable rules of AGENTS.md as code, run in CI and by the hook. |

```bash
bun run src/cli.ts guard
# ✅ [AGENTS.md guard] 1 spec file(s) checked, no violations.
```

The guard checks `waitForTimeout`, XPath and CSS class selectors, direct `@playwright/test` imports, Page Objects built outside fixtures, `expect` inside Page Objects and literal credentials. Rules that need judgement (is this assertion meaningful?) are left to review.

---

## 🧪 Running Automated Tests
```bash
bunx tsc --noEmit              # typecheck
bun test tests/suite.test.ts   # unit tests
bun run src/cli.ts guard       # AGENTS.md rules on every *.spec.ts
```

Expected result: all tests in `tests/suite.test.ts` pass (StoryParser, PlaywrightGenerator, DataSynthesizer, SelfHealer, Zod contracts, MCP protocol compliance and the guard, including a test that the generator's own output passes it). CI runs the three commands on every push and pull request.

---

## 👨‍💻 Author

**Manuel Morales Calderón**  
*QA Lead & Test Automation Architect · Pioneering Agentic AI Testing*  
- 📍 Madrid, Spain (Hybrid / 100% Remote)  
- 💼 [LinkedIn Profile](https://www.linkedin.com/in/qa-manuelm)  
- 📧 [manumorales16@gmail.com](mailto:manumorales16@gmail.com)  
- 📜 Cambridge English B2 (First Certificate in English / FCE)  
- 🎓 B.Sc. Environmental Sciences & M.Sc. Agricultural Chemistry (Universidad Autónoma de Madrid)

---

## 📄 License
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
