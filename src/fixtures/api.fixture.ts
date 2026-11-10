/**
 * API Client Fixture
 * Provides an authenticated, type-safe API request client integrated with Playwright.
 */

import { test as base, APIRequestContext } from '@playwright/test';

export interface ApiRequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  endpoint: string;
  body?: any;
  headers?: Record<string, string>;
  token?: string;
}

export interface ApiResponse<T = any> {
  status: number;
  body: T;
  headers: Record<string, string>;
  ok: boolean;
}

export interface ApiFixture {
  request: <T = any>(options: ApiRequestOptions) => Promise<ApiResponse<T>>;
}

export const apiFixture = base.extend<{ apiClient: ApiFixture }>({
  apiClient: async ({ request }, use) => {
    const client: ApiFixture = {
      request: async <T = any>(options: ApiRequestOptions): Promise<ApiResponse<T>> => {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(options.headers || {})
        };

        if (options.token) {
          headers['Authorization'] = `Bearer ${options.token}`;
        }

        const response = await request.fetch(options.endpoint, {
          method: options.method,
          headers,
          data: options.body ? JSON.stringify(options.body) : undefined
        });

        let body: any;
        const contentType = response.headers()['content-type'] || '';
        if (contentType.includes('application/json')) {
          body = await response.json().catch(() => null);
        } else {
          body = await response.text();
        }

        return {
          status: response.status(),
          body: body as T,
          headers: response.headers(),
          ok: response.ok()
        };
      }
    };

    await use(client);
  }
});
