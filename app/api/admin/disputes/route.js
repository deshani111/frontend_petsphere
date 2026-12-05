import { endpoint, json } from '../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../modules/bookings/booking-rules.mjs';
import { getCurrentAdmin } from '../../../../modules/admin/admin.service';
import { prisma } from '../../../../lib/prisma';
export const GET = endpoint(async () => {
  if (!await getCurrentAdmin()) throw new BookingError('Admin access is required.', 403);
  const rows = await prisma.booking_dispute.findMany({ orderBy: { created_at: 'desc' } });
  return json({ disputes: JSON.parse(JSON.stringify(rows, (_, value) => typeof value === 'bigint' ? String(value) : value)) });
});
