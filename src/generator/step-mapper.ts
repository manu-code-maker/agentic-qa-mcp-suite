/**
 * Deterministic mapping of Gherkin-style clauses (When / Then) to Playwright code.
 *
 * No LLM is involved: each clause is matched against a small set of patterns.
 * A clause that matches no pattern returns null so the generator can flag it as
 * UNMAPPED instead of inventing an assertion that proves nothing.
 */

/** Single-quoted TypeScript string literal. */
export function lit(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ')}'`;
}

/** Escape text for use inside a RegExp source. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
}

const QUOTED = /"([^"]+)"/;

/** Maps a `When` clause to a statement, or null if no pattern matches. */
export function mapWhen(clause: string): string | null {
  const text = clause.trim();

  // user enters "VALUE" into the coupon input field
  const enter = text.match(/\benters?\s+"([^"]*)"\s+(?:into|in)\s+the\s+(.+?)(?:\s+(?:input|text))?(?:\s+(?:field|box))?$/i);
  if (enter) {
    return `await pageObject.enterField(${lit(enter[2].trim())}, ${lit(enter[1])});`;
  }

  // clicks on the "Aplicar Cupón" button  /  clicks the "Pay" link
  const click = text.match(/\bclicks?\s+(?:on\s+)?the\s+"([^"]+)"\s*(button|link)?/i);
  if (click) {
    const role = (click[2] || 'button').toLowerCase();
    return `await page.getByRole(${lit(role)}, { name: new RegExp(${lit(escapeRegex(click[1]))}, 'i') }).click();`;
  }

  // navigates to "/path"
  const nav = text.match(/\bnavigates?\s+to\s+"([^"]+)"/i);
  if (nav) {
    return `await page.goto(${lit(nav[1])});`;
  }

  return null;
}

/** Maps a `Then` clause to an assertion, or null if no pattern matches. */
export function mapThen(clause: string): string | null {
  const text = clause.trim();
  const quoted = text.match(QUOTED);

  // "<exact message>" is displayed / shown / visible
  if (quoted && /\b(displayed|shown|visible|appears?)\b/i.test(text)) {
    return `await expect(page.getByText(${lit(quoted[1])})).toBeVisible();`;
  }

  // the checkout button remains enabled / disabled
  const button = text.match(/\b(\w+)\s+button\s+(?:remains|stays|is)\s+(enabled|disabled)\b/i);
  if (button) {
    const matcher = button[2].toLowerCase() === 'enabled' ? 'toBeEnabled' : 'toBeDisabled';
    return `await expect(page.getByRole('button', { name: new RegExp(${lit(escapeRegex(button[1]))}, 'i') })).${matcher}();`;
  }

  // an alert / error message is displayed (no exact text given)
  if (/\b(alert|error)\b/i.test(text) && /\b(displayed|shown|visible|appears?)\b/i.test(text)) {
    return 'await expect(pageObject.errorAlert).toBeVisible();';
  }

  // user is redirected to "/path"
  const redirect = text.match(/\b(?:redirected|navigated)\s+to\s+"([^"]+)"/i);
  if (redirect) {
    return `await expect(page).toHaveURL(new RegExp(${lit(escapeRegex(redirect[1]))}));`;
  }

  return null;
}
