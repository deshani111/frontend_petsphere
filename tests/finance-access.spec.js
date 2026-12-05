import { test, expect } from '@playwright/test';

test('financial APIs deny unauthenticated readers', async ({ request }) => {
  for (const path of ['/api/admin/finance', '/api/admin/payouts', '/api/admin/refunds', '/api/admin/disputes', '/api/sitter/earnings', '/api/sitter/disputes', '/api/owner/disputes']) {
    const response = await request.get(path);
    expect([401, 403], `${path} should require a role`).toContain(response.status());
  }
});

test('financial mutation APIs deny unauthenticated callers', async ({ request }) => {
  for (const [path, method, data] of [
    ['/api/admin/payouts', 'post', { earningId: '1' }],
    ['/api/admin/payouts/1', 'patch', { status: 'COMPLETED', bankReference: 'test', transferDate: '2026-12-05' }],
    ['/api/admin/earnings/1/charges', 'patch', { gatewayFee: '1.00' }],
    ['/api/admin/refunds', 'post', { paymentId: '1', amount: '1.00', reason: 'test' }],
    ['/api/admin/refunds/1', 'patch', { status: 'COMPLETED', gatewayReference: 'test' }],
    ['/api/admin/disputes/1', 'patch', { decision: 'REJECT', notes: 'test' }],
    ['/api/sitter/disputes/1', 'patch', { response: 'test' }],
    ['/api/owner/disputes', 'post', { bookingId: '1', paymentId: '1', reason: 'NO_SHOW', description: 'test' }],
  ]) {
    const response = await request[method](path, { data });
    expect([401, 403], `${method.toUpperCase()} ${path} should require a role`).toContain(response.status());
  }
});
