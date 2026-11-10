/**
 * Test Options and Merged Fixtures
 * The SINGLE SOURCE OF TRUTH for test and expect imports across the enterprise framework.
 * 
 * Complies with Constitution Rule 1.1:
 * "Never import test or expect from @playwright/test directly in test specs."
 */

import { mergeTests, expect } from '@playwright/test';
import { apiFixture } from './api.fixture.js';
import { pomFixture } from './pom.fixture.js';

export const test = mergeTests(apiFixture, pomFixture);
export { expect };
export type { Page, Locator } from '@playwright/test';
