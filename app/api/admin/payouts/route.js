import { endpoint, input, json } from '../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../modules/bookings/booking-rules.mjs';
import { getCurrentAdmin } from '../../../../modules/admin/admin.service';
import { prisma } from '../../../../lib/prisma';
import { requestPayout } from '../../../../modules/finance/finance.service';
export const GET = endpoint(async () => {
  if (!await getCurrentAdmin()) throw new BookingError('Admin access is required.', 403);
  return json({ payouts: JSON.parse(JSON.stringify(await prisma.sitter_payout.findMany({ orderBy: { created_at: 'desc' } }), (_, value) => typeof value === 'bigint' ? String(value) : value)) });
});
export const POST = endpoint(async request => {
  const admin = await getCurrentAdmin();
  if (!admin) throw new BookingError('Admin access is required.', 403);
  return json({ payout: await requestPayout(BigInt(admin.id), (await input(request)).earningId) }, 201);
});
