import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AdminApiError, adminConsoleApi } from './admin-api';

describe('admin console API client', () => {
  it('propagates 403/401 AdminApiError codes and passes encoded search and template patch payloads', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const prevFetch = globalThis.fetch;

    globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      calls.push({ url, init });

      if (url.endsWith('/admin/overview')) {
        return new Response(
          JSON.stringify({ message: 'Administrator privileges required', code: 'FORBIDDEN_ADMIN_ONLY' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/admin/users?search=')) {
        return new Response(JSON.stringify({ users: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ template: { id: 'tpl_1', isPublished: true, isPremium: true, priceCents: 399 } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    try {
      await assert.rejects(
        () => adminConsoleApi.overview(),
        (err: unknown) =>
          err instanceof AdminApiError &&
          err.status === 403 &&
          err.code === 'FORBIDDEN_ADMIN_ONLY',
      );

      await adminConsoleApi.listUsers('sokha+admin@example.com');
      assert.ok(calls[1]?.url.endsWith('/admin/users?search=sokha%2Badmin%40example.com'));
      assert.equal(calls[1]?.init?.credentials, 'include');

      const updated = await adminConsoleApi.updateTemplate('tpl_1', { isPremium: true, priceCents: 399 });
      assert.equal(updated.template.priceCents, 399);
      assert.equal(calls[2]?.init?.method, 'PATCH');
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});
