/**
 * Page Object Model Fixtures
 * Centralizes dependency injection for all page objects and context management.
 */

import { test as base } from '@playwright/test';

export interface BasePomFixtures {
  resetStorageState: () => Promise<void>;
}

export const pomFixture = base.extend<BasePomFixtures>({
  resetStorageState: async ({ context, page }, use) => {
    await use(async () => {
      await context.clearCookies();
      await context.clearPermissions();
      try {
        await page.evaluate(() => {
          if (typeof window !== 'undefined') {
            window.localStorage?.clear();
            window.sessionStorage?.clear();
          }
        });
      } catch {
        // Ignored if page is on about:blank
      }
    });
  }
});
