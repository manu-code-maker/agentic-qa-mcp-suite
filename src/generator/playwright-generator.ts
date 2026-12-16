/**
 * Playwright Test Generator (Enterprise Constitution Compliant)
 * Generates robust, production-ready Playwright suites conforming to AGENTS.md rules.
 */

import { ParsedUserStory, AcceptanceCriterion } from './story-parser.js';
import { lit, mapWhen, mapThen } from './step-mapper.js';

export interface GeneratorOptions {
  includePageObjectModel?: boolean;
  useSyntheticData?: boolean;
  locale?: string;
  baseUrl?: string;
}

export class PlaywrightGenerator {
  /**
   * Generates an enterprise-grade TypeScript Playwright spec conforming strictly to AGENTS.md.
   */
  public static generateSpec(story: ParsedUserStory, options: GeneratorOptions = {}): string {
    const opts = {
      includePageObjectModel: true,
      useSyntheticData: true,
      locale: 'es_ES',
      baseUrl: 'http://localhost:3000',
      ...options
    };

    const pomClassName = this.toPascalCase(story.title) + 'Page';
    const testCasesCode = story.criteria
      .map(criterion => this.generateTestCase(criterion, pomClassName, story.targetUrl))
      .join('\n\n');

    return `/**
 * Automated Enterprise Test Suite for ${story.id}: ${story.title}
 * Autonomously generated according to AGENTS.md Architecture Constitution.
 * 
 * Target Persona: ${story.role}
 * Business Value: ${story.businessValue}
 */

// CONSTITUTION RULE 1.1: Import test and expect from fixtures/test-options only
import { test, expect } from '../../src/fixtures/test-options.js';

// =========================================================================
// PAGE OBJECT MODEL (POM) - Locators & Actions only. Zero assertions.
// =========================================================================
class ${pomClassName} {
  constructor(private page: import('@playwright/test').Page) {}

  async navigate() {
    await this.page.goto('${story.targetUrl}');
    await this.page.waitForLoadState('domcontentloaded');
  }

  // CONSTITUTION RULE 1.2: Resilient Locators via Accessibility Tree
  get mainContainer() {
    return this.page.getByRole('main').or(this.page.getByTestId('main-content'));
  }

  get submitButton() {
    return this.page.getByRole('button', { name: /confirmar|finalizar|submit|pagar|guardar|aplicar/i });
  }

  get errorAlert() {
    return this.page.getByRole('alert');
  }

  async enterField(labelOrTestId: string, value: string) {
    const field = this.page.getByLabel(new RegExp(labelOrTestId, 'i'))
      .or(this.page.getByPlaceholder(new RegExp(labelOrTestId, 'i')))
      .or(this.page.getByTestId(labelOrTestId));
    await field.fill(value);
  }
}

// =========================================================================
// TEST SPECIFICATION SUITE
// =========================================================================
// CONSTITUTION RULE 1.1: the Page Object is injected as a fixture, never instantiated in a test or hook
const storyTest = test.extend<{ pageObject: ${pomClassName} }>({
  pageObject: async ({ page, resetStorageState }, use) => {
    await resetStorageState();
    const pageObject = new ${pomClassName}(page);
    await pageObject.navigate();
    await use(pageObject);
  },
});

storyTest.describe('${story.id} - ${story.title}', () => {
${testCasesCode}

});
`;
  }

  /**
   * Reports how many When/Then clauses were mapped to real Playwright code.
   * Unmapped clauses are emitted as annotations and need to be written by hand.
   */
  public static coverage(story: ParsedUserStory): { whenMapped: number; whenTotal: number; thenMapped: number; thenTotal: number } {
    const all = story.criteria;
    const count = (list: string[], fn: (c: string) => string | null) => list.filter(c => fn(c) !== null).length;
    return {
      whenTotal: all.reduce((n, c) => n + c.when.length, 0),
      whenMapped: all.reduce((n, c) => n + count(c.when, mapWhen), 0),
      thenTotal: all.reduce((n, c) => n + c.then.length, 0),
      thenMapped: all.reduce((n, c) => n + count(c.then, mapThen), 0)
    };
  }

  private static generateTestCase(criterion: AcceptanceCriterion, pomName: string, targetUrl: string): string {
    const tag = criterion.type === 'negative' ? '@negative' : criterion.type === 'boundary' ? '@boundary' : '@positive';

    const comment = (kind: string, items: string[]) => items.map(i => `      // ${kind}: ${i}`).join('\n');

    const clauseLines = (kind: 'when' | 'then', items: string[], mapper: (c: string) => string | null) =>
      items.map(item => {
        const code = mapper(item);
        return code !== null
          ? `      // ${kind === 'when' ? 'When' : 'Then'}: ${item}\n      ${code}`
          : `      // UNMAPPED ${kind === 'when' ? 'When' : 'Then'}: ${item}\n      test.info().annotations.push({ type: 'unmapped-${kind}', description: ${lit(item)} });`;
      }).join('\n');

    const hasThenAssertion = criterion.then.some(t => mapThen(t) !== null);
    const fixme = hasThenAssertion
      ? ''
      : `\n      test.fixme(true, 'No assertion could be derived from the Then clauses; write it by hand.');`;

    return `  storyTest(${lit(`${criterion.id}: ${criterion.scenario}`)}, { tag: ['${tag}', '@e2e'] }, async ({ page, pageObject }) => {
    await test.step(${lit(`Given: ${criterion.given[0] ?? 'context'}`)}, async () => {
${comment('Given', criterion.given)}
    });

    await test.step(${lit(`When: ${criterion.when[0] ?? 'action'}`)}, async () => {
${clauseLines('when', criterion.when, mapWhen)}
    });

    await test.step(${lit(`Then: ${criterion.then[0] ?? 'outcome'}`)}, async () => {
${clauseLines('then', criterion.then, mapThen)}${fixme}
    });
  });`;
  }

  private static toPascalCase(str: string): string {
    return str
      .replace(/[^a-zA-Z0-9 ]/g, '')
      .split(' ')
      .filter(w => w.length > 0)
      .map(w => w[0].toUpperCase() + w.substring(1).toLowerCase())
      .join('');
  }

  private static escapeQuotes(str: string): string {
    return str.replace(/'/g, "\\'");
  }
}
