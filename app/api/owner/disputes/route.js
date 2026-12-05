import { endpoint, json, input, owner } from '../../../../modules/bookings/booking-http';
import { prisma } from '../../../../lib/prisma';
import { openDispute } from '../../../../modules/finance/finance.service';
export const GET = endpoint(async () => {
  const ownerId = await owner();
  const rows = await prisma.booking_dispute.findMany({ where: { owner_id: ownerId }, orderBy: { created_at: 'desc' } });
  return json({ disputes: JSON.parse(JSON.stringify(rows, (_, value) => typeof value === 'bigint' ? String(value) : value)) });
});
export const POST = endpoint(async request => json({ dispute: await openDispute(await owner(), await input(request)) }, 201));
