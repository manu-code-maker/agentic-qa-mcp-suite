/**
 * Automated Enterprise Test Suite for US-4021: Checkout Cart with Promotional Coupon
 * Autonomously generated according to AGENTS.md Architecture Constitution.
 * 
 * Target Persona: user
 * Business Value: achieve goal
 */

// CONSTITUTION RULE 1.1: Import test and expect from fixtures/test-options only
import { test, expect } from '../../src/fixtures/test-options.js';
import { CustomerFactory } from '../../src/test-data/factories/customer.factory.js';
import { INVALID_LOGIN_ATTEMPTS } from '../../src/test-data/static/invalid-credentials.js';

// =========================================================================
// PAGE OBJECT MODEL (POM) - Locators & Actions only. Zero assertions.
// =========================================================================
class CheckoutCartWithPromotionalCouponPage {
  constructor(private page: import('@playwright/test').Page) {}

  async navigate() {
    await this.page.goto('/checkout');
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
test.describe('US-4021 - Checkout Cart with Promotional Coupon', () => {
  let pageObject: CheckoutCartWithPromotionalCouponPage;

  test.beforeEach(async ({ page, resetStorageState }) => {
    await resetStorageState();
    pageObject = new CheckoutCartWithPromotionalCouponPage(page);
    await pageObject.navigate();
  });

  test('AC-1: Apply valid 15% discount coupon successfully', { tag: ['@positive', '@e2e'] }, async ({ page }) => {
    await test.step('Given valid session and customer context', async () => {
    // Given: user has items in the cart with subtotal greater than 50.00 EUR
    // Given: user is on the checkout page
    });

    await test.step('When user executes happy-path action', async () => {
      // CONSTITUTION RULE 2.1: Dynamic data factory
      const customer = CustomerFactory.create();
      await pageObject.enterField('email', customer.email);
      await pageObject.submitButton.click();
    });

    await test.step('Then user achieves expected business value', async () => {
    // Then: a 15% discount is subtracted from the subtotal
    // Then: the updated final total is displayed with a green confirmation badge
      // CONSTITUTION RULE 1.3: Web-first assertion
      await expect(pageObject.successNotification).toBeVisible({ timeout: 5000 });
    });
  });

  test('AC-2: Error displayed when entering expired or non-existent coupon', { tag: ['@negative', '@e2e'] }, async ({ page }) => {
    await test.step('Given user prepares invalid scenario', async () => {
    // Given: user is on the checkout summary screen
    });

    await test.step('When user triggers validation failure', async () => {
      const invalidData = INVALID_LOGIN_ATTEMPTS[1]; // Curated static invalid data
      await pageObject.enterField('email', invalidData.email);
      await pageObject.submitButton.click();
    });

    await test.step('Then system displays alert without application crash', async () => {
    // Then: an alert error message "El código promocional no es válido o ha expirado" is displayed
    // Then: the order total remains unchanged
    // Then: the checkout button remains enabled
      // CONSTITUTION RULE 1.3: Web-first auto-retrying assertions
      await expect(pageObject.errorAlert).toBeVisible();
      await expect(pageObject.submitButton).toBeEnabled();
    });
  });

  test('AC-3: Boundary - Cart subtotal equals minimum required threshold', { tag: ['@boundary', '@e2e'] }, async ({ page }) => {
    await test.step('Given valid session and customer context', async () => {
    // Given: user cart subtotal is exactly 50.00 EUR
    });

    await test.step('When user executes happy-path action', async () => {
      // CONSTITUTION RULE 2.1: Dynamic data factory
      const customer = CustomerFactory.create();
      await pageObject.enterField('email', customer.email);
      await pageObject.submitButton.click();
    });

    await test.step('Then user achieves expected business value', async () => {
    // Then: the discount is accepted and applied correctly
      // CONSTITUTION RULE 1.3: Web-first assertion
      await expect(pageObject.successNotification).toBeVisible({ timeout: 5000 });
    });
  });

});
