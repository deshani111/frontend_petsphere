import { prisma } from '../../lib/prisma';
import { BookingError, cents, money, identifier } from '../bookings/booking-rules.mjs';
import { commissionBps, splitCents, adjustmentCents, disputeDays, disputeWindowOpen, payoutEligible, refundWithinBalance } from './finance-rules.mjs';

const activeDispute = { status: { in: ['OPEN', 'UNDER_REVIEW'] } };
const display = value => JSON.parse(JSON.stringify(value, (_, item) => typeof item === 'bigint' ? String(item) : item));
const audit = (tx, actor, action, entityType, entityId, details = {}) => tx.finance_audit.create({ data: { actor_user_id: actor, action, entity_type: entityType, entity_id: entityId, details } });
const requireText = (value, max, label) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BookingError(`Enter a valid ${label}.`);
  return value.trim();
};
const amount = value => {
  try { const n = cents(value); if (n <= 0 || n > 9999999999) throw Error(); return n; }
  catch { throw new BookingError('Enter a valid positive amount.'); }
};

export async function recordEarning(tx, payment, booking) {
  if (payment.status !== 'completed' || !payment.verified_at || !booking.sitter_id) return;
  const gross = cents(payment.amount), rate = commissionBps(process.env.PLATFORM_COMMISSION_BPS);
  const parts = splitCents(gross, rate);
  const earning = await tx.sitter_earning.upsert({
    where: { payment_id: payment.payment_id },
    update: {},
    create: { payment_id: payment.payment_id, booking_id: booking.booking_id, sitter_id: booking.sitter_id,
      gross_amount: money(gross), commission_bps: rate, commission_amount: money(parts.commission),
      sitter_amount: money(parts.sitter), currency: payment.currency, status: 'PENDING' },
  });
  await audit(tx, null, 'PAYMENT_EARNING_RECORDED', 'sitter_earning', earning.earning_id, { paymentId: String(payment.payment_id), commissionBps: rate });
}

export async function releaseEligible(tx, now = new Date(), sitterId = null) {
  const cutoff = new Date(now.getTime() - disputeDays(process.env.DISPUTE_PERIOD_DAYS) * 86400000);
  const rows = await tx.sitter_earning.findMany({ where: { status: 'PENDING', ...(sitterId ? { sitter_id: sitterId } : {}),
    booking: { status: 'completed', completed_at: { lte: cutoff }, disputes: { none: activeDispute } },
    payment: { refunds: { none: { status: { in: ['APPROVED', 'PROCESSING'] } } } } }, select: { earning_id: true } });
  if (rows.length) await tx.sitter_earning.updateMany({ where: { earning_id: { in: rows.map(row => row.earning_id) }, status: 'PENDING' }, data: { status: 'AVAILABLE', available_at: now } });
  return rows.length;
}

export async function sitterFinance(sitterId) {
  return prisma.$transaction(async tx => {
    await releaseEligible(tx, new Date(), sitterId);
    const [earnings, payouts, disputes] = await Promise.all([
      tx.sitter_earning.findMany({ where: { sitter_id: sitterId }, include: { booking: { select: { status: true, pet: { select: { pet_name: true } } } }, payment: { select: { gateway_payment_id: true, payment_date: true } } }, orderBy: { created_at: 'desc' } }),
      tx.sitter_payout.findMany({ where: { sitter_id: sitterId }, orderBy: { created_at: 'desc' } }),
      tx.booking_dispute.findMany({ where: { sitter_id: sitterId }, orderBy: { created_at: 'desc' } }),
    ]);
    const summary = { totalEarnings: 0, pending: 0, available: 0, onHold: 0, paidOut: 0 };
    for (const row of earnings) { const net = Number(row.sitter_amount) - Number(row.earning_adjustment); summary.totalEarnings += net;
      if (row.status === 'PENDING') summary.pending += net;
      if (row.status === 'AVAILABLE') summary.available += net;
      if (row.status === 'ON_HOLD') summary.onHold += net;
    }
    summary.paidOut = payouts.filter(row => row.status === 'COMPLETED').reduce((sum, row) => sum + Number(row.amount), 0);
    return display({ summary, earnings, payouts, disputes });
  });
}

export async function adminFinance(filters = {}) {
  return prisma.$transaction(async tx => {
    await releaseEligible(tx);
    const sitterId = filters.sitterId ? identifier(filters.sitterId) : null;
    const where = sitterId ? { sitter_id: sitterId } : {};
    const payoutStatus = filters.payoutStatus || null;
    if (payoutStatus && !['REQUESTED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(payoutStatus)) throw new BookingError('Invalid payout status filter.');
    const parseDate = value => {
      if (!value) return null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BookingError('Invalid payout date filter.');
      const date = new Date(`${value}T00:00:00.000Z`);
      if (date.toISOString().slice(0, 10) !== value) throw new BookingError('Invalid payout date filter.');
      return date;
    };
    const from = parseDate(filters.from), to = parseDate(filters.to);
    if (from && to && from > to) throw new BookingError('Payout date range is invalid.');
    const payoutWhere = { ...where, ...(payoutStatus ? { status: payoutStatus } : {}), ...(from || to ? { created_at: { ...(from ? { gte: from } : {}), ...(to ? { lt: new Date(to.getTime() + 86400000) } : {}) } } : {}) };
    const [earnings, payouts, disputes, refunds, paidTotal, unledgeredPayments, legacyCompletions, earningGroups, refundTotal] = await Promise.all([
      tx.sitter_earning.findMany({ where, include: { pet_sitter: { select: { users: { select: { first_name: true, last_name: true, email: true } } } }, payment: { select: { gateway_payment_id: true, status: true, verified_at: true } }, booking: { select: { status: true, completed_at: true } } }, orderBy: { created_at: 'desc' }, take: 500 }),
      tx.sitter_payout.findMany({ where: payoutWhere, orderBy: { created_at: 'desc' }, take: 500 }),
      tx.booking_dispute.findMany({ where: sitterId ? { sitter_id: sitterId } : {}, orderBy: { created_at: 'desc' }, take: 500 }),
      tx.payment_refund.findMany({ where: sitterId ? { payment: { booking: { sitter_id: sitterId } } } : {}, orderBy: { created_at: 'desc' }, take: 500 }),
      tx.sitter_payout.aggregate({ where: { ...where, status: 'COMPLETED' }, _sum: { amount: true } }),
      tx.payment.count({ where: { status: 'completed', verified_at: { not: null }, earnings: null, booking: { sitter_id: sitterId ? sitterId : { not: null } } } }),
      tx.booking.count({ where: { status: 'completed', completed_at: null, ...(sitterId ? { sitter_id: sitterId } : {}) } }),
      tx.sitter_earning.groupBy({ by: ['status'], where, _sum: { gross_amount: true, commission_amount: true, sitter_amount: true, refunded_amount: true, earning_adjustment: true } }),
      tx.payment_refund.aggregate({ where: { status: 'COMPLETED', ...(sitterId ? { payment: { booking: { sitter_id: sitterId } } } : {}) }, _sum: { amount: true } }),
    ]);
    const sum = (groups, key) => groups.reduce((n, row) => n + Number(row._sum[key] || 0), 0);
    const net = groups => sum(groups, 'sitter_amount') - sum(groups, 'earning_adjustment');
    return display({ summary: { unledgeredPayments, legacyCompletions, ownerPayments: sum(earningGroups, 'gross_amount'), platformCommissions: sum(earningGroups, 'commission_amount') - sum(earningGroups, 'refunded_amount') + sum(earningGroups, 'earning_adjustment'),
      sitterEarnings: net(earningGroups),
      pending: net(earningGroups.filter(row => row.status === 'PENDING')),
      available: net(earningGroups.filter(row => row.status === 'AVAILABLE')),
      onHold: net(earningGroups.filter(row => row.status === 'ON_HOLD')),
      paidOut: Number(paidTotal._sum.amount || 0),
      refunded: Number(refundTotal._sum.amount || 0) }, earnings, payouts, disputes, refunds });
  });
}

export async function openDispute(ownerId, body) {
  const bookingId = identifier(body.bookingId), paymentId = identifier(body.paymentId);
  const reason = requireText(body.reason, 50, 'complaint reason');
  if (!['NO_SHOW', 'REFUSED_SERVICE', 'PARTIAL_SERVICE', 'NOT_AS_AGREED', 'OTHER'].includes(reason)) throw new BookingError('Invalid complaint reason.');
  const description = requireText(body.description, 4000, 'description');
  const evidence = body.evidence ?? [];
  if (!Array.isArray(evidence) || evidence.length > 10 || evidence.some(item => typeof item !== 'string' || item.length > 500)) throw new BookingError('Invalid evidence references.');
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${bookingId} FOR UPDATE`;
    const booking = await tx.booking.findFirst({ where: { booking_id: bookingId, owner_id: ownerId }, include: { pet_sitter: true, pet_owner: true } });
    if (!booking?.sitter_id || !['in_progress', 'completed'].includes(booking.status)) throw new BookingError('Booking is not eligible for a dispute.', 409);
    if (!disputeWindowOpen(booking.completed_at, new Date(), disputeDays(process.env.DISPUTE_PERIOD_DAYS))) throw new BookingError('The dispute period has ended.', 409);
    const payment = await tx.payment.findFirst({ where: { payment_id: paymentId, booking_id: bookingId, status: 'completed', verified_at: { not: null } } });
    if (!payment) throw new BookingError('Verified payment not found.', 404);
    if (await tx.booking_dispute.findFirst({ where: { booking_id: bookingId, ...activeDispute } })) throw new BookingError('An active dispute already exists.', 409);
    const dispute = await tx.booking_dispute.create({ data: { booking_id: bookingId, payment_id: paymentId, owner_id: ownerId, sitter_id: booking.sitter_id, reason, description, evidence } });
    await audit(tx, booking.pet_owner?.user_id ?? null, 'DISPUTE_OPENED', 'booking_dispute', dispute.dispute_id, { bookingId: String(bookingId) });
    await tx.sitter_earning.updateMany({ where: { booking_id: bookingId, status: { in: ['PENDING', 'AVAILABLE'] } }, data: { status: 'ON_HOLD' } });
    await tx.notification.create({ data: { user_id: booking.pet_sitter.user_id, type: 'dispute', message: `A complaint was opened for booking #${bookingId}.`, link: '/sitter/earnings' } });
    const admins = await tx.admin.findMany({ select: { user_id: true } });
    if (admins.length) await tx.notification.createMany({ data: admins.map(row => ({ user_id: row.user_id, type: 'dispute', message: `A complaint needs review for booking #${bookingId}.`, link: '/admin/finance' })) });
    return display(dispute);
  });
}

export async function respondDispute(sitterId, id, response) {
  const text = requireText(response, 4000, 'response');
  return prisma.$transaction(async tx => {
    const disputeId = identifier(id);
    const result = await tx.booking_dispute.updateMany({ where: { dispute_id: disputeId, sitter_id: sitterId, ...activeDispute, sitter_response: null }, data: { sitter_response: text, status: 'UNDER_REVIEW' } });
    if (!result.count) throw new BookingError('Dispute not found or already answered.', 409);
    const sitter = await tx.pet_sitter.findUnique({ where: { sitter_id: sitterId }, select: { user_id: true } });
    await audit(tx, sitter.user_id, 'DISPUTE_RESPONSE', 'booking_dispute', disputeId);
    return { ok: true };
  });
}

export async function decideDispute(adminId, id, body) {
  const disputeId = identifier(id), decision = body.decision;
  if (!['REJECT', 'REFUND'].includes(decision)) throw new BookingError('Invalid decision.');
  const notes = requireText(body.notes, 4000, 'resolution notes');
  return prisma.$transaction(async tx => {
    const dispute = await tx.booking_dispute.findUnique({ where: { dispute_id: disputeId } });
    if (!dispute) throw new BookingError('Dispute not found.', 404);
    await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${dispute.booking_id} FOR UPDATE`;
    if (!['OPEN', 'UNDER_REVIEW'].includes(dispute.status)) throw new BookingError('Dispute already resolved.', 409);
    let refund = null;
    if (decision === 'REFUND') refund = await approveRefundInTx(tx, adminId, dispute.payment_id, body.amount, notes, disputeId);
    await tx.booking_dispute.update({ where: { dispute_id: disputeId }, data: { status: decision === 'REJECT' ? 'REJECTED' : 'UNDER_REVIEW', admin_decision: decision, resolution_notes: notes, refund_amount: refund?.amount ?? null, resolved_at: decision === 'REJECT' ? new Date() : null } });
    await audit(tx, adminId, 'DISPUTE_DECISION', 'booking_dispute', disputeId, { decision });
    if (decision === 'REJECT') await tx.sitter_earning.updateMany({ where: { booking_id: dispute.booking_id, status: 'ON_HOLD' }, data: { status: 'PENDING' } });
    const owner = await tx.pet_owner.findUnique({ where: { owner_id: dispute.owner_id }, select: { user_id: true } });
    const sitter = await tx.pet_sitter.findUnique({ where: { sitter_id: dispute.sitter_id }, select: { user_id: true } });
    await tx.notification.createMany({ data: [owner.user_id, sitter.user_id].map(userId => ({ user_id: userId, type: 'dispute', message: `Booking #${dispute.booking_id} complaint decision: ${decision === 'REJECT' ? 'rejected' : 'refund approved'}.`, link: userId === owner.user_id ? `/owner/bookings/${dispute.booking_id}` : '/sitter/earnings' })) });
    return display({ decision, refund });
  });
}

async function approveRefundInTx(tx, adminId, paymentId, rawAmount, reason, disputeId = null) {
  const requested = amount(rawAmount);
  const payment = await tx.payment.findUnique({ where: { payment_id: paymentId } });
  if (!payment || payment.status !== 'completed' || !payment.verified_at || !payment.gateway_payment_id) throw new BookingError('Verified PayHere payment required.', 409);
  const prior = await tx.payment_refund.findMany({ where: { payment_id: paymentId, status: { in: ['APPROVED', 'PROCESSING', 'COMPLETED'] } } });
  if (prior.some(row => row.status !== 'COMPLETED')) throw new BookingError('A refund is already pending for this payment.', 409);
  if (!refundWithinBalance(requested, cents(payment.amount), prior.reduce((n, row) => n + cents(row.amount), 0))) throw new BookingError('Refund exceeds the unrefunded payment amount.', 409);
  const refund = await tx.payment_refund.create({ data: { payment_id: paymentId, dispute_id: disputeId, amount: money(requested), currency: payment.currency, reason, requested_by: adminId } });
  await audit(tx, adminId, 'REFUND_APPROVED', 'payment_refund', refund.refund_id, { amount: money(requested) });
  await tx.sitter_earning.updateMany({ where: { payment_id: paymentId, status: { in: ['PENDING', 'AVAILABLE'] } }, data: { status: 'ON_HOLD' } });
  return refund;
}

export async function approveRefund(adminId, body) {
  const paymentId = identifier(body.paymentId), reason = requireText(body.reason, 1000, 'refund reason');
  return prisma.$transaction(async tx => {
    const payment = await tx.payment.findUnique({ where: { payment_id: paymentId } });
    if (!payment?.booking_id) throw new BookingError('Payment not found.', 404);
    await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${payment.booking_id} FOR UPDATE`;
    return display(await approveRefundInTx(tx, adminId, paymentId, body.amount, reason));
  });
}

export async function finishRefund(adminId, id, body) {
  if (body.status !== 'COMPLETED') throw new BookingError('Choose a valid refund status.');
  const refundId = identifier(id), reference = requireText(body.gatewayReference, 150, 'PayHere refund reference');
  return prisma.$transaction(async tx => {
    const current = await tx.payment_refund.findUnique({ where: { refund_id: refundId }, include: { payment: true } });
    if (!current?.payment.booking_id) throw new BookingError('Refund not found.', 404);
    await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${current.payment.booking_id} FOR UPDATE`;
    const refund = await tx.payment_refund.findUnique({ where: { refund_id: refundId } });
    if (!['APPROVED', 'PROCESSING'].includes(refund.status)) throw new BookingError('Refund is already finalized.', 409);
    const updated = await tx.payment_refund.update({ where: { refund_id: refundId }, data: { status: 'COMPLETED', gateway_reference: reference, confirmed_by: adminId, completed_at: new Date() } });
    await audit(tx, adminId, 'REFUND_CONFIRMED', 'payment_refund', refundId, { reference });
    const earning = await tx.sitter_earning.findUnique({ where: { payment_id: refund.payment_id } });
    let remaining = false;
    if (earning) {
      const totalRefunded = await tx.payment_refund.aggregate({ where: { payment_id: refund.payment_id, status: 'COMPLETED' }, _sum: { amount: true } });
      const refunded = cents(totalRefunded._sum.amount ?? 0), adjustment = adjustmentCents(refunded, cents(earning.gross_amount), cents(earning.sitter_amount));
      remaining = adjustment < cents(earning.sitter_amount);
      await tx.sitter_earning.update({ where: { earning_id: earning.earning_id }, data: { refunded_amount: money(refunded), earning_adjustment: money(adjustment), status: earning.status === 'PAID' ? 'PAID' : adjustment >= cents(earning.sitter_amount) ? 'REVERSED' : 'ON_HOLD' } });
    }
    if (cents((await tx.payment_refund.aggregate({ where: { payment_id: refund.payment_id, status: 'COMPLETED' }, _sum: { amount: true } }))._sum.amount ?? 0) === cents(current.payment.amount)) await tx.payment.update({ where: { payment_id: refund.payment_id }, data: { status: 'refunded' } });
    if (refund.dispute_id) await tx.booking_dispute.update({ where: { dispute_id: refund.dispute_id }, data: { status: 'RESOLVED', resolved_at: new Date() } });
    const booking = await tx.booking.findUnique({ where: { booking_id: current.payment.booking_id }, select: { pet_owner: { select: { user_id: true } } } });
    await tx.notification.create({ data: { user_id: booking.pet_owner.user_id, type: 'refund', message: `PayHere refund ${reference} for booking #${current.payment.booking_id} was recorded.`, link: '/owner/payments' } });
    if (earning && earning.status !== 'PAID' && remaining) {
      const open = await tx.booking_dispute.count({ where: { booking_id: earning.booking_id, ...activeDispute } });
      if (!open) await tx.sitter_earning.update({ where: { earning_id: earning.earning_id }, data: { status: 'PENDING' } });
    }
    return display(updated);
  });
}

export async function processRefund(adminId, id) {
  const refundId = identifier(id);
  return prisma.$transaction(async tx => {
    const current = await tx.payment_refund.findUnique({ where: { refund_id: refundId } });
    if (!current) throw new BookingError('Refund not found.', 404);
    const result = await tx.payment_refund.updateMany({ where: { refund_id: refundId, status: 'APPROVED' }, data: { status: 'PROCESSING' } });
    if (!result.count) throw new BookingError('Refund is already processing or finalized.', 409);
    await audit(tx, adminId, 'REFUND_PROCESSING', 'payment_refund', refundId);
    return { ok: true };
  });
}

export async function failRefund(adminId, id, notes) {
  const refundId = identifier(id), reason = requireText(notes, 1000, 'failure notes');
  return prisma.$transaction(async tx => {
    const row = await tx.payment_refund.findUnique({ where: { refund_id: refundId }, include: { payment: true } });
    if (!row?.payment.booking_id) throw new BookingError('Refund not found.', 404);
    await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${row.payment.booking_id} FOR UPDATE`;
    const updated = await tx.payment_refund.updateMany({ where: { refund_id: refundId, status: { in: ['APPROVED', 'PROCESSING'] } }, data: { status: 'FAILED', reason: `${row.reason} | Failed: ${reason}`.slice(0, 1000), confirmed_by: adminId } });
    if (!updated.count) throw new BookingError('Refund is already finalized.', 409);
    await audit(tx, adminId, 'REFUND_FAILED', 'payment_refund', refundId, { notes: reason });
    if (!await tx.booking_dispute.count({ where: { booking_id: row.payment.booking_id, ...activeDispute } })) await tx.sitter_earning.updateMany({ where: { payment_id: row.payment_id, status: 'ON_HOLD' }, data: { status: 'PENDING' } });
    return { ok: true };
  });
}

export async function requestPayout(adminId, earningId) {
  const id = identifier(earningId);
  return prisma.$transaction(async tx => {
    const existing = await tx.sitter_earning.findUnique({ where: { earning_id: id } });
    if (!existing) throw new BookingError('Earning not found.', 404);
    await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${existing.booking_id} FOR UPDATE`;
    await releaseEligible(tx);
    const earning = await tx.sitter_earning.findUnique({ where: { earning_id: id }, include: { booking: { include: { disputes: { where: activeDispute } } } } });
    const pendingRefunds = await tx.payment_refund.count({ where: { payment_id: earning.payment_id, status: { in: ['APPROVED', 'PROCESSING'] } } });
    const payable = cents(earning.sitter_amount) - cents(earning.earning_adjustment);
    if (!payoutEligible({ status: earning.status, openDisputes: earning.booking.disputes.length, pendingRefunds, payoutCents: payable, balanceCents: payable })) throw new BookingError('Earning is not available for payout.', 409);
    if (await tx.sitter_payout.findFirst({ where: { earning_id: id, status: { in: ['REQUESTED', 'PROCESSING', 'COMPLETED'] } } })) throw new BookingError('Payout already exists.', 409);
    const payout = await tx.sitter_payout.create({ data: { earning_id: id, sitter_id: earning.sitter_id, amount: money(payable), currency: earning.currency, created_by: adminId } });
    await audit(tx, adminId, 'PAYOUT_REQUESTED', 'sitter_payout', payout.payout_id, { amount: money(payable) });
    return display(payout);
  });
}

export async function recordCharges(adminId, earningId, body) {
  const id = identifier(earningId);
  const parseCharge = value => {
    try { const charge = cents(value); if (!Number.isSafeInteger(charge) || charge > 9999999999) throw Error(); return money(charge); } catch { throw new BookingError('Enter a nonnegative charge with at most two decimals.'); }
  };
  const gatewayFee = parseCharge(body.gatewayFee), otherCharges = parseCharge(body.otherCharges ?? '0.00');
  return prisma.$transaction(async tx => {
    const earning = await tx.sitter_earning.findUnique({ where: { earning_id: id } });
    if (!earning) throw new BookingError('Earning not found.', 404);
    const updated = await tx.sitter_earning.update({ where: { earning_id: id }, data: { gateway_fee: gatewayFee, other_charges: otherCharges } });
    await audit(tx, adminId, 'GATEWAY_CHARGES_RECORDED', 'sitter_earning', id, { gatewayFee, otherCharges });
    return display(updated);
  });
}

export async function updatePayout(adminId, id, body) {
  const payoutId = identifier(id), status = body.status;
  if (!['PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'].includes(status)) throw new BookingError('Invalid payout status.');
  const reference = status === 'COMPLETED' ? requireText(body.bankReference, 150, 'bank transfer reference') : null;
  const transferDate = status === 'COMPLETED' ? new Date(body.transferDate) : null;
  if (status === 'COMPLETED' && (!body.transferDate || !Number.isFinite(+transferDate) || transferDate > new Date())) throw new BookingError('Enter the actual bank transfer date.');
  return prisma.$transaction(async tx => {
    const current = await tx.sitter_payout.findUnique({ where: { payout_id: payoutId }, include: { earning: true } });
    if (!current) throw new BookingError('Payout not found.', 404);
    await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${current.earning.booking_id} FOR UPDATE`;
    const row = await tx.sitter_payout.findUnique({ where: { payout_id: payoutId }, include: { earning: { include: { booking: { include: { disputes: { where: activeDispute } } } } } } });
    if (!['REQUESTED', 'PROCESSING'].includes(row.status)) throw new BookingError('Payout is already finalized.', 409);
    if (['PROCESSING', 'COMPLETED'].includes(status)) {
      const pendingRefunds = await tx.payment_refund.count({ where: { payment_id: row.earning.payment_id, status: { in: ['APPROVED', 'PROCESSING'] } } });
      if (!payoutEligible({ status: row.earning.status, openDisputes: row.earning.booking.disputes.length, pendingRefunds, payoutCents: cents(row.amount), balanceCents: cents(row.earning.sitter_amount) - cents(row.earning.earning_adjustment) })) throw new BookingError('Payout is blocked or its balance has changed.', 409);
    }
    const updated = await tx.sitter_payout.update({ where: { payout_id: payoutId }, data: { status, ...(reference ? { bank_reference: reference, transfer_date: transferDate, confirmed_by: adminId } : {}), notes: typeof body.notes === 'string' ? body.notes.slice(0, 1000) : null } });
    await audit(tx, adminId, 'PAYOUT_STATUS_CHANGED', 'sitter_payout', payoutId, { status, reference });
    if (status === 'COMPLETED') {
      await tx.sitter_earning.update({ where: { earning_id: row.earning_id }, data: { status: 'PAID' } });
      const sitter = await tx.pet_sitter.findUnique({ where: { sitter_id: row.sitter_id }, select: { user_id: true } });
      await tx.notification.create({ data: { user_id: sitter.user_id, type: 'payout', message: `Bank payout ${reference} was recorded for booking #${row.earning.booking_id}.`, link: '/sitter/earnings' } });
    }
    return display(updated);
  });
}
