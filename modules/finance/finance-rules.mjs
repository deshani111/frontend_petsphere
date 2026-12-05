export function commissionBps(value) {
  const rate = value === undefined || value === '' ? 1000 : Number(value);
  if (!Number.isInteger(rate) || rate < 0 || rate > 10000) throw new Error('PLATFORM_COMMISSION_BPS must be an integer from 0 to 10000.');
  return rate;
}

export function splitCents(gross, rate) {
  if (!Number.isSafeInteger(gross) || gross <= 0 || !Number.isInteger(rate) || rate < 0 || rate > 10000) throw new Error('Invalid earnings calculation.');
  const commission = Math.round(gross * rate / 10000);
  return { commission, sitter: gross - commission };
}

export function adjustmentCents(refunded, gross, sitter) {
  if (![refunded, gross, sitter].every(Number.isSafeInteger) || gross <= 0 || refunded < 0 || refunded > gross || sitter < 0 || sitter > gross) throw new Error('Invalid refund adjustment.');
  return Math.round(refunded * sitter / gross);
}

export function disputeDays(value) {
  const days = value === undefined || value === '' ? 7 : Number(value);
  if (!Number.isInteger(days) || days < 0 || days > 90) throw new Error('DISPUTE_PERIOD_DAYS must be an integer from 0 to 90.');
  return days;
}

export function disputeWindowOpen(completedAt, now, days) {
  return completedAt === null || now.getTime() <= completedAt.getTime() + days * 86400000;
}

export function payoutEligible({ status, openDisputes, pendingRefunds, payoutCents, balanceCents }) {
  return status === 'AVAILABLE' && openDisputes === 0 && pendingRefunds === 0 && payoutCents > 0 && payoutCents === balanceCents;
}

export function refundWithinBalance(requestedCents, paymentCents, reservedCents) {
  return Number.isSafeInteger(requestedCents) && requestedCents > 0 && Number.isSafeInteger(paymentCents) && paymentCents > 0 && Number.isSafeInteger(reservedCents) && reservedCents >= 0 && requestedCents + reservedCents <= paymentCents;
}
