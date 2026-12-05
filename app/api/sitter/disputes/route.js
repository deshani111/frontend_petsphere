import { endpoint, json } from '../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../modules/bookings/booking-rules.mjs';
import { getCurrentSitter, serialize } from '../../../../modules/sitter/sitter.service';
import { prisma } from '../../../../lib/prisma';
export const GET = endpoint(async () => {
  const sitter = await getCurrentSitter();
  if (!sitter) throw new BookingError('Sitter access is required.', 403);
  return json({ disputes: serialize(await prisma.booking_dispute.findMany({ where: { sitter_id: sitter.sitter_id }, orderBy: { created_at: 'desc' } })) });
});
