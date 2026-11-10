# 🏛️ Agentic QA Constitution: Playwright Enterprise Framework

Rules and architectural constraints for any AI coding agent working in this repository.
Violations of the MUST or WON'T rules will cause automated CI rejection.

---

## 1. Core Principles (MUST)

### 1.1 Dependency Injection & Imports
- **Never import `test` or `expect` from `@playwright/test` directly in test specs.**
- Always import `test` and `expect` from `src/fixtures/test-options`:
  ```typescript
  import { test, expect } from '../../src/fixtures/test-options.js';
  ```
- All Page Objects, API clients, and auth contexts must be injected as test fixtures, never instantiated manually with `new MyPage(page)` inside test bodies.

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
- **Never use hard-coded sleeps**: `page.waitForTimeout()` is strictly prohibited.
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
- **Page Objects contain only element locators and action methods; they NEVER contain assertions (`expect`).** Assertions belong strictly in the test specification.
- A test that alters persistent state must revert it in `test.afterEach` or via an API cleanup teardown.

---

## 2. Best Practices (SHOULD)

- **Test Data Strategy**: Happy-path and form data should be generated on-demand using Faker factories (`src/test-data/factories/`). Negative/boundary test cases must use curated sets from `src/test-data/static/`.
- **Hybrid Test Flow**: If a test requires preconditions (e.g., an authenticated user with items in the cart), execute the setup via API fixtures in 100ms instead of clicking through the UI. Reserve UI execution for the actual feature under test.
- **Tags & Metadata**: Tag tests explicitly (`@smoke`, `@regression`, `@api`, `@critical`) to allow selective shard execution in CI/CD.
- **Selector Caching**: When utilizing agentic actions, register the resolved locator in `src/agentic/cache/locator-cache.json` for deterministic replay.

---

## 3. Strict Prohibitions (WON'T)

- **NO XPath**: `page.locator('//xpath')` is strictly rejected.
- **NO Raw CSS Class Selectors**: Never bind to fragile styling classes (`.btn-primary-v2`, `div > div > span`).
- **NO `waitForTimeout()`**: Any pull request containing arbitrary timeouts will be automatically closed.
- **NO Hardcoded Credentials**: Passwords, tokens, and base URLs must be resolved from `process.env`.
- **NO Unskipped Broken Tests**: Never loosen a Zod contract or remove an assertion to make a failing test pass. If backend contracts differ, flag with `test.fixme()` and document the discrepancy.
