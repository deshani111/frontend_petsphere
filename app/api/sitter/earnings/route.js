import { endpoint, json } from '../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../modules/bookings/booking-rules.mjs';
import { getCurrentSitter } from '../../../../modules/sitter/sitter.service';
import { sitterFinance } from '../../../../modules/finance/finance.service';

export const GET = endpoint(async () => {
  const sitter = await getCurrentSitter();
  if (!sitter) throw new BookingError('Sitter access is required.', 403);
  const finance = await sitterFinance(sitter.sitter_id);
  const transactions = finance.earnings.map(row => ({ id: row.booking_id, earningId: row.earning_id, date: row.created_at,
    pet: row.booking.pet.pet_name, owner: '', service: 'Pet care', total: Number(row.sitter_amount) - Number(row.earning_adjustment),
    gross: Number(row.gross_amount), commission: Number(row.commission_amount), status: row.booking.status, earningStatus: row.status,
    paymentStatus: 'completed', paymentReference: row.payment.gateway_payment_id }));
  const now = new Date();
  return json({ summary: { ...finance.summary, monthEarnings: transactions.filter(row => new Date(row.date).getUTCMonth() === now.getUTCMonth() && new Date(row.date).getUTCFullYear() === now.getUTCFullYear()).reduce((n, row) => n + row.total, 0),
    pendingPayout: finance.summary.pending + finance.summary.available, completedCount: transactions.filter(row => row.status === 'completed').length },
    transactions, payouts: finance.payouts, disputes: finance.disputes,
    monthly: Array.from({ length: 6 }, (_, i) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1)); return { label: d.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), amount: transactions.filter(row => new Date(row.date).getUTCMonth() === d.getUTCMonth() && new Date(row.date).getUTCFullYear() === d.getUTCFullYear()).reduce((n, row) => n + row.total, 0) }; }) });
});
