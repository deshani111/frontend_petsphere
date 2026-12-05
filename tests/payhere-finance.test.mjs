import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutHash, md5, nextPaymentStatus, verifySignature } from '../modules/payments/payhere-rules.mjs';

test('PayHere success requires the verified callback signature', () => {
  const fields = { merchant_id: 'merchant', order_id: 'PS-123', payhere_amount: '10000.00', payhere_currency: 'LKR', status_code: '2' };
  fields.md5sig = md5(fields.merchant_id + fields.order_id + fields.payhere_amount + fields.payhere_currency + fields.status_code + md5('secret'));
  assert.equal(verifySignature(fields, 'merchant', 'secret'), true);
  assert.equal(verifySignature({ ...fields, payhere_amount: '10001.00' }, 'merchant', 'secret'), false);
  assert.equal(verifySignature({ ...fields, md5sig: 'bad' }, 'merchant', 'secret'), false);
  assert.equal(checkoutHash('merchant', 'PS-123', '10000.00', 'secret').length, 32);
});

test('duplicate and failed callbacks cannot turn a completed payment into a failed payment', () => {
  assert.equal(nextPaymentStatus('pending', '2'), 'completed');
  assert.equal(nextPaymentStatus('completed', '2'), 'completed');
  assert.equal(nextPaymentStatus('completed', '-2'), 'completed');
  assert.equal(nextPaymentStatus('pending', '-2'), 'failed');
  assert.equal(nextPaymentStatus('completed', '-3'), 'chargeback');
  assert.equal(nextPaymentStatus('chargeback', '2'), 'chargeback');
});
