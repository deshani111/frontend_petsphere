import { endpoint, input, json } from '../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../modules/bookings/booking-rules.mjs';
import { getCurrentAdmin } from '../../../../modules/admin/admin.service';
import { prisma } from '../../../../lib/prisma';
import { approveRefund } from '../../../../modules/finance/finance.service';
export const GET = endpoint(async () => {
  if (!await getCurrentAdmin()) throw new BookingError('Admin access is required.', 403);
  return json({ refunds: JSON.parse(JSON.stringify(await prisma.payment_refund.findMany({ include: { payment: { select: { gateway_payment_id: true, amount: true, status: true } } }, orderBy: { created_at: 'desc' } }), (_, value) => typeof value === 'bigint' ? String(value) : value)) });
});
export const POST = endpoint(async request => {
  const admin = await getCurrentAdmin();
  if (!admin) throw new BookingError('Admin access is required.', 403);
  return json({ refund: await approveRefund(BigInt(admin.id), await input(request)) }, 201);
});
