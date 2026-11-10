/**
 * Curated Static Test Data: Negative and Boundary Scenarios
 * Used for parameterized negative testing matrices without dynamic volatility.
 */

export const INVALID_LOGIN_ATTEMPTS = [
  {
    description: 'Empty credentials payload',
    email: '',
    password: '',
    expectedStatus: 400
  },
  {
    description: 'Malformed email syntax without domain',
    email: 'user-without-domain',
    password: 'ValidPassword123!',
    expectedStatus: 422
  },
  {
    description: 'Non-existent customer account',
    email: 'unregistered.qa.test@domain-does-not-exist.com',
    password: 'SomePassword999!',
    expectedStatus: 401
  },
  {
    description: 'SQL injection attempt in email field',
    email: "' OR 1=1; --",
    password: 'Password123!',
    expectedStatus: 400
  },
  {
    description: 'Password exceeding maximum boundary limit (256 chars)',
    email: 'qa.test.boundary@example.com',
    password: 'A'.repeat(257),
    expectedStatus: 400
  }
];

export const INVALID_COUPON_CODES = [
  { code: 'EXPIRED99', reason: 'Expired promotional coupon' },
  { code: 'INVALID_CODE_XYZ', reason: 'Non-existent code in catalog' },
  { code: 'TOOLOW', reason: 'Subtotal does not satisfy minimum order threshold' },
  { code: '   ', reason: 'Whitespace-only coupon string' }
];
