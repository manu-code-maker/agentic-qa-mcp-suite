/**
 * Agentic QA Suite Enterprise Unit Tests
 */

import { describe, it, expect } from 'bun:test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { StoryParser } from '../src/generator/story-parser.js';
import { PlaywrightGenerator } from '../src/generator/playwright-generator.js';
import { mapWhen, mapThen } from '../src/generator/step-mapper.js';
import { DataSynthesizer } from '../src/synth/data-synthesizer.js';
import { CustomerFactory, OrderFactory } from '../src/test-data/factories/customer.factory.js';
import { INVALID_LOGIN_ATTEMPTS } from '../src/test-data/static/invalid-credentials.js';
import { SelfHealer } from '../src/healing/self-healer.js';
import { QaMcpServer } from '../src/mcp/qa-mcp-server.js';
import { AuthTokenResponseSchema, LoginRequestSchema } from '../src/api/schemas/auth.schema.js';
import { CouponValidationResponseSchema } from '../src/api/schemas/checkout.schema.js';
import { checkSpecSource, runGuard } from '../src/guard/agents-guard.js';

describe('StoryParser', () => {
  it('should parse a persona sentence wrapped over several lines', () => {
    const markdown = [
      '# US-4021: Checkout Cart with Promotional Coupon',
      '',
      'As a registered online shopper,',
      'I want to apply a valid promotional discount code during checkout,',
      'so that I can reduce the total purchase price before final payment authorization.',
      '',
      '### Scenario 1: Apply coupon',
      '- **Given** user is on the checkout page'
    ].join('\n');

    const parsed = StoryParser.parse(markdown);
    expect(parsed.role).toBe('registered online shopper');
    expect(parsed.action).toBe('apply a valid promotional discount code during checkout');
    expect(parsed.businessValue).toBe('I can reduce the total purchase price before final payment authorization');
  });

  it('should still parse a single-line persona sentence', () => {
    const parsed = StoryParser.parse('As a customer, I want to pay, so that I get my order.');
    expect(parsed.role).toBe('customer');
    expect(parsed.action).toBe('pay');
    expect(parsed.businessValue).toBe('I get my order');
  });

  it('should parse user story markdown and extract criteria with types', () => {
    const markdown = `
# US-500: Express Shipping Calculation
**URL:** /checkout/shipping

As a customer, I want to select express courier delivery, so that my package arrives in 24 hours.

### Scenario 1: Standard positive delivery selection
- Given user is on the shipping options screen
- When user chooses "Express 24h"
- Then extra fee of 4.99 EUR is added

### Scenario 2: Error when postal code is unsupported
- Given user enters unsupported postal code
- When user clicks continue
- Then alert message is displayed
    `;

    const parsed = StoryParser.parse(markdown);
    expect(parsed.id).toBe('US-500');
    expect(parsed.title).toContain('Express Shipping Calculation');
    expect(parsed.targetUrl).toBe('/checkout/shipping');
    expect(parsed.criteria.length).toBe(2);
    expect(parsed.criteria[0].type).toBe('positive');
    expect(parsed.criteria[1].type).toBe('negative');
  });
});

describe('PlaywrightGenerator (Constitution Compliance)', () => {
  it('should generate an enterprise spec using fixtures/test-options and test.step()', () => {
    const parsed = {
      id: 'US-999',
      title: 'Payment Gateway',
      role: 'buyer',
      action: 'pay order',
      businessValue: 'secure checkout',
      targetUrl: '/pay',
      criteria: [
        {
          id: 'AC-1',
          scenario: 'Successful credit card charge',
          type: 'positive' as const,
          given: ['user has items'],
          when: ['submits valid card'],
          then: ['charge is confirmed']
        }
      ]
    };

    const spec = PlaywrightGenerator.generateSpec(parsed);
    // CONSTITUTION RULE 1.1: Import from fixtures/test-options
    expect(spec).toContain("import { test, expect } from '../../src/fixtures/test-options.js';");
    expect(spec).not.toContain("import { test, expect } from '@playwright/test';");
    
    // CONSTITUTION RULE 1.5: test.step wrapping
    expect(spec).toContain("await test.step('Given");
    expect(spec).toContain("await test.step('When");
    expect(spec).toContain("await test.step('Then");

    // Page Object Model structure
    expect(spec).toContain('class PaymentGatewayPage');
    expect(spec).toContain('getByRole');
  });
});

describe('Zod Contract Schemas (Strict Schemas)', () => {
  it('should validate conforming Auth payload', () => {
    const validAuth = {
      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.validtokenpayload12345',
      tokenType: 'Bearer',
      expiresIn: 3600,
      user: {
        id: 'usr_123',
        email: 'qa.test@example.com',
        roles: ['admin', 'tester']
      }
    };

    const result = AuthTokenResponseSchema.parse(validAuth);
    expect(result.accessToken).toBe(validAuth.accessToken);
    expect(result.tokenType).toBe('Bearer');
  });

  it('should reject unannounced extra fields (strictObject)', () => {
    const dirtyPayload = {
      email: 'user@example.com',
      password: 'ValidPassword123!',
      rogueBackendField: 'unexpected_leak'
    };

    expect(() => LoginRequestSchema.parse(dirtyPayload)).toThrow();
  });

  it('should validate coupon validation response', () => {
    const couponResponse = {
      valid: true,
      discountPercentage: 15,
      discountAmount: 7.50,
      newTotal: 42.50,
      message: 'Cupón aplicado con éxito'
    };

    expect(CouponValidationResponseSchema.parse(couponResponse)).toBeTruthy();
  });
});

describe('Test Data Strategy (Dual Strategy)', () => {
  it('should provide static curated negative attempts', () => {
    expect(INVALID_LOGIN_ATTEMPTS.length).toBeGreaterThan(3);
    const sqlInjection = INVALID_LOGIN_ATTEMPTS.find(a => a.description.includes('SQL injection'));
    expect(sqlInjection).toBeDefined();
    expect(sqlInjection?.email).toContain("' OR 1=1");
  });

  it('should dynamically generate happy-path customers with Faker factory', () => {
    const customer = CustomerFactory.create();
    expect(customer.id).toMatch(/^CUST-[0-9]+/);
    expect(customer.email).toContain('@example-qa.com');
    expect(customer.address.city).toBe('Madrid');
  });

  it('should generate NIFs with a valid mod-23 control letter', () => {
    expect(DataSynthesizer.nifLetter(12345678)).toBe('Z'); // known valid NIF: 12345678Z
    for (let i = 0; i < 200; i++) {
      const nif = DataSynthesizer.generateCustomer().taxId;
      expect(nif).toMatch(/^[0-9]{8}[A-Z]$/);
      expect(nif[8]).toBe('TRWAGMYFPDXBNJZSQVHLCKE'[parseInt(nif.slice(0, 8), 10) % 23]);
    }
  });

  it('should generate calculated checkout baskets via factory', () => {
    const basket = OrderFactory.createBasket('SUMMER15');
    expect(basket.orderId).toMatch(/^ORD-/);
    expect(basket.items.length).toBeGreaterThan(0);
    expect(basket.discountAmount).toBeGreaterThan(0);
  });
});

describe('SelfHealer with Stagehand Action Caching', () => {
  it('should persist a healed locator and reuse it from the cache without re-resolving', () => {
    const original = SelfHealer.cachePath;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-cache-'));
    SelfHealer.cachePath = path.join(dir, 'cache.json');
    try {
      const ctx = { brokenSelector: '#legacy-checkout-btn', tagName: 'button', innerText: 'Pagar', cacheKey: 'checkout:pay' };
      const first = SelfHealer.getOrHeal(ctx);
      expect(first.isFromCache).toBeFalsy();

      const second = SelfHealer.getOrHeal({ brokenSelector: '#another-broken-selector', cacheKey: 'checkout:pay' });
      expect(second.isFromCache).toBe(true);
      expect(second.strategy).toBe('cached');
      expect(second.playwrightCode).toBe(first.playwrightCode);
      expect(second.confidenceScore).toBe(first.confidenceScore);
    } finally {
      SelfHealer.cachePath = original;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should escape quotes in generated locators', () => {
    const [top] = SelfHealer.heal({ brokenSelector: '#x', dataTestId: "a'b" });
    expect(top.playwrightCode).toBe("page.getByTestId('a\\'b')");
    const [role] = SelfHealer.heal({ brokenSelector: '#y', tagName: 'a', innerText: 'Ir a /inicio' });
    expect(role.playwrightCode).toContain('\\/inicio');
  });

  it('should refuse to heal with no usable context', () => {
    expect(() => SelfHealer.getOrHeal({ brokenSelector: '#nothing', cacheKey: 'k' })).toThrow();
  });

  it('should perform heuristic accessibility tree healing on cache miss', () => {
    const freshHealing = SelfHealer.heal({
      brokenSelector: 'div.form > button.v2_submit',
      tagName: 'button',
      innerText: 'Finalizar Pedido',
      dataTestId: 'checkout-submit-btn'
    });

    expect(freshHealing[0].strategy).toBe('testid');
    expect(freshHealing[0].confidenceScore).toBe(98);
    expect(freshHealing[0].playwrightCode).toBe("page.getByTestId('checkout-submit-btn')");
  });
});

describe('QaMcpServer', () => {
  it('should list available MCP tools', () => {
    const response = QaMcpServer.handleRequest({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/list'
    });

    expect(response.result.tools.length).toBe(3);
    const toolNames = response.result.tools.map((t: any) => t.name);
    expect(toolNames).toContain('generate_playwright_suite');
    expect(toolNames).toContain('synthesize_test_data');
    expect(toolNames).toContain('heal_broken_selector');
  });
});

describe('QaMcpServer protocol compliance', () => {
  it('should answer initialize with serverInfo and tools capability', () => {
    const res = QaMcpServer.handleRequest({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } });
    expect(res.result.capabilities.tools).toBeDefined();
    expect(res.result.serverInfo.name).toBe('agentic-qa-mcp-suite');
  });

  it('should expose every tool with an inputSchema', () => {
    for (const tool of QaMcpServer.TOOLS) {
      expect(tool.inputSchema.type).toBe('object');
    }
  });

  it('should wrap tools/call results as MCP text content', () => {
    const res = QaMcpServer.handleRequest({
      jsonrpc: '2.0', id: 2, method: 'tools/call',
      params: { name: 'synthesize_test_data', arguments: { type: 'customer', count: 2 } }
    });
    expect(res.result.content[0].type).toBe('text');
    expect(JSON.parse(res.result.content[0].text).count).toBe(2);
  });

  it('should report unknown tools as isError instead of crashing', () => {
    const res = QaMcpServer.handleRequest({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'nope' } });
    expect(res.result.isError).toBe(true);
  });
});

describe('Step mapper (clauses -> Playwright code)', () => {
  it('maps enter and click When clauses', () => {
    expect(mapWhen('user enters "SUMMER15" into the coupon input field')).toBe("await pageObject.enterField('coupon', 'SUMMER15');");
    expect(mapWhen('clicks on the "Aplicar Cupón" button')).toContain("getByRole('button'");
    expect(mapWhen('user applies coupon "SUMMER15"')).toBeNull();
  });

  it('maps quoted messages, button state and alerts in Then clauses', () => {
    expect(mapThen('an error message "Invalid code" is displayed')).toBe("await expect(page.getByText('Invalid code')).toBeVisible();");
    expect(mapThen('the checkout button remains enabled')).toContain('toBeEnabled()');
    expect(mapThen('an alert message is displayed')).toContain('errorAlert');
    expect(mapThen('the order total remains unchanged')).toBeNull();
  });

  it('escapes quotes so generated code stays valid', () => {
    expect(mapThen(`message "It's wrong" is shown`)).toContain("It\\'s wrong");
  });
});

describe('PlaywrightGenerator assertion honesty', () => {
  const story = (then: string[], when: string[] = ['user clicks the "Pay" button']) => ({
    id: 'US-1', title: 'Pay', role: 'buyer', action: 'pay', businessValue: 'revenue', targetUrl: '/pay',
    criteria: [{ id: 'AC-1', scenario: 'pays', type: 'positive' as const, given: ['on page'], when, then }]
  });

  it('derives different assertions from different Then clauses', () => {
    const a = PlaywrightGenerator.generateSpec(story(['message "Paid" is displayed']));
    const b = PlaywrightGenerator.generateSpec(story(['message "Declined" is displayed']));
    expect(a).toContain("getByText('Paid')");
    expect(b).toContain("getByText('Declined')");
    expect(a).not.toContain("getByText('Declined')");
  });

  it('never fabricates an assertion for unmapped Then clauses', () => {
    const spec = PlaywrightGenerator.generateSpec(story(['the total is correct']));
    expect(spec).toContain('UNMAPPED Then: the total is correct');
    expect(spec).toContain('test.fixme(true');
    expect(spec).not.toContain('successNotification');
  });

  it('reports mapping coverage', () => {
    const cov = PlaywrightGenerator.coverage(story(['message "Paid" is displayed', 'the total is correct']));
    expect(cov).toEqual({ whenMapped: 1, whenTotal: 1, thenMapped: 1, thenTotal: 2 });
  });
});

describe('AGENTS.md guard', () => {
  const rulesHit = (source: string) => checkSpecSource(source).map(v => v.rule);

  it('flags each machine-verifiable WON\'T / MUST rule', () => {
    const bad = [
      "import { test, expect } from '@playwright/test';",
      "test('x', async ({ page }) => {",
      "  const login = new LoginPage(page);",
      "  await page.waitForTimeout(2000);",
      "  await page.locator('//div[2]/form/input[1]').click();",
      "  await page.locator('.btn-primary-v2').click();",
      "  await page.locator('div.checkout > button').click();",
      "  const password = 'Sup3rSecret';",
      "});",
      "class CartPage {",
      "  async check() { await expect(this.total).toBeVisible(); }",
      "}"
    ].join('\n');
    const violations = checkSpecSource(bad, 'bad.spec.ts');
    expect(violations.map(v => v.line)).toEqual([1, 3, 4, 5, 6, 7, 8, 11]);
    expect(violations.every(v => v.file === 'bad.spec.ts')).toBe(true);
  });

  it('allows Page Objects built inside a test.extend fixture, and ignores comments', () => {
    const ok = [
      "import { test, expect } from '../../src/fixtures/test-options.js';",
      "const storyTest = test.extend<{ cart: CartPage }>({",
      "  cart: async ({ page }, use) => { await use(new CartPage(page)); },",
      "});",
      "// never use page.waitForTimeout(1000) or page.locator('//xpath')",
      "storyTest('y', async ({ cart }) => { await expect(cart.total).toBeVisible(); });"
    ].join('\n');
    expect(rulesHit(ok)).toEqual([]);
  });

  it('accepts the specs the generator produces (the generator obeys its own constitution)', () => {
    for (const story of ['US-4021-checkout-discount.md', 'US-1082-user-registration.md']) {
      const markdown = fs.readFileSync(path.join(import.meta.dir, '..', 'examples', 'specs', story), 'utf-8');
      const spec = PlaywrightGenerator.generateSpec(StoryParser.parse(markdown));
      expect(rulesHit(spec)).toEqual([]);
    }
  });

  it('finds no violations in the committed example specs', () => {
    const result = runGuard(path.join(import.meta.dir, '..'));
    expect(result.files).toBeGreaterThan(0);
    expect(result.violations).toEqual([]);
  });
});
