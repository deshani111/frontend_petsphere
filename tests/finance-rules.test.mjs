import test from 'node:test';
import assert from 'node:assert/strict';
import { commissionBps, splitCents, adjustmentCents, disputeDays, disputeWindowOpen, payoutEligible, refundWithinBalance } from '../modules/finance/finance-rules.mjs';

test('commission is configured in basis points with a safe default', () => {
  assert.equal(commissionBps(undefined), 1000);
  assert.equal(commissionBps('1250'), 1250);
  assert.throws(() => commissionBps('10001'));
  assert.throws(() => commissionBps('1.2'));
});

test('earnings split preserves every cent', () => {
  assert.deepEqual(splitCents(1_000_000, 1000), { commission: 100_000, sitter: 900_000 });
  assert.deepEqual(splitCents(101, 1000), { commission: 10, sitter: 91 });
  assert.equal(splitCents(101, 1000).commission + splitCents(101, 1000).sitter, 101);
});

test('full and partial refunds adjust only the original earning', () => {
  assert.equal(adjustmentCents(1_000_000, 1_000_000, 900_000), 900_000);
  assert.equal(adjustmentCents(250_000, 1_000_000, 900_000), 225_000);
  assert.equal(adjustmentCents(500_000, 1_000_000, 900_000) - adjustmentCents(250_000, 1_000_000, 900_000), 225_000);
  assert.throws(() => adjustmentCents(1_000_001, 1_000_000, 900_000));
});

test('dispute period is configurable and bounded', () => {
  assert.equal(disputeDays(undefined), 7);
  assert.equal(disputeDays('0'), 0);
  assert.throws(() => disputeDays('-1'));
  assert.throws(() => disputeDays('91'));
});

test('owner can report during the configured period after completion', () => {
  const completion = new Date('2026-12-01T10:00:00.000Z');
  assert.equal(disputeWindowOpen(completion, new Date('2026-12-08T10:00:00.000Z'), 7), true);
  assert.equal(disputeWindowOpen(completion, new Date('2026-12-08T10:00:00.001Z'), 7), false);
  assert.equal(disputeWindowOpen(null, new Date('2026-12-08T10:00:00.001Z'), 7), true);
});

test('payout requires an available matching balance without disputes or refunds', () => {
  const eligible = { status: 'AVAILABLE', openDisputes: 0, pendingRefunds: 0, payoutCents: 90000, balanceCents: 90000 };
  assert.equal(payoutEligible(eligible), true);
  assert.equal(payoutEligible({ ...eligible, status: 'PENDING' }), false);
  assert.equal(payoutEligible({ ...eligible, openDisputes: 1 }), false);
  assert.equal(payoutEligible({ ...eligible, pendingRefunds: 1 }), false);
  assert.equal(payoutEligible({ ...eligible, balanceCents: 67500 }), false);
});

test('refund approval respects earlier completed and pending refunds', () => {
  assert.equal(refundWithinBalance(25000, 100000, 0), true);
  assert.equal(refundWithinBalance(75000, 100000, 25000), true);
  assert.equal(refundWithinBalance(75001, 100000, 25000), false);
  assert.equal(refundWithinBalance(0, 100000, 0), false);
});
