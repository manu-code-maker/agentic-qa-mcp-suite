/**
 * Playwright Test Generator (Enterprise Constitution Compliant)
 * Generates robust, production-ready Playwright suites conforming to AGENTS.md rules.
 */

import { ParsedUserStory, AcceptanceCriterion } from './story-parser.js';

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
import { CustomerFactory } from '../../src/test-data/factories/customer.factory.js';
import { INVALID_LOGIN_ATTEMPTS } from '../../src/test-data/static/invalid-credentials.js';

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

  get successNotification() {
    return this.page.getByRole('status').or(this.page.getByText(/éxito|completado|success|confirmado|descuento aplicado/i));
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
test.describe('${story.id} - ${story.title}', () => {
  let pageObject: ${pomClassName};

  test.beforeEach(async ({ page, resetStorageState }) => {
    await resetStorageState();
    pageObject = new ${pomClassName}(page);
    await pageObject.navigate();
  });

${testCasesCode}

});
`;
  }

  private static generateTestCase(criterion: AcceptanceCriterion, pomName: string, targetUrl: string): string {
    const isNegative = criterion.type === 'negative';
    const isBoundary = criterion.type === 'boundary';
    const tag = isNegative ? '@negative' : isBoundary ? '@boundary' : '@positive';

    const givenSteps = criterion.given.map(g => `    // Given: ${g}`).join('\n');
    const whenSteps = criterion.when.map(w => `    // When: ${w}`).join('\n');
    const thenSteps = criterion.then.map(t => `    // Then: ${t}`).join('\n');

    let stepsBlock = '';

    if (isNegative) {
      stepsBlock = `    await test.step('Given user prepares invalid scenario', async () => {
${givenSteps}
    });

    await test.step('When user triggers validation failure', async () => {
      const invalidData = INVALID_LOGIN_ATTEMPTS[1]; // Curated static invalid data
      await pageObject.enterField('email', invalidData.email);
      await pageObject.submitButton.click();
    });

    await test.step('Then system displays alert without application crash', async () => {
${thenSteps}
      // CONSTITUTION RULE 1.3: Web-first auto-retrying assertions
      await expect(pageObject.errorAlert).toBeVisible();
      await expect(pageObject.submitButton).toBeEnabled();
    });`;
    } else {
      stepsBlock = `    await test.step('Given valid session and customer context', async () => {
${givenSteps}
    });

    await test.step('When user executes happy-path action', async () => {
      // CONSTITUTION RULE 2.1: Dynamic data factory
      const customer = CustomerFactory.create();
      await pageObject.enterField('email', customer.email);
      await pageObject.submitButton.click();
    });

    await test.step('Then user achieves expected business value', async () => {
${thenSteps}
      // CONSTITUTION RULE 1.3: Web-first assertion
      await expect(pageObject.successNotification).toBeVisible({ timeout: 5000 });
    });`;
    }

    return `  test('${criterion.id}: ${this.escapeQuotes(criterion.scenario)}', { tag: ['${tag}', '@e2e'] }, async ({ page }) => {
${stepsBlock}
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
