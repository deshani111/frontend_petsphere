import { endpoint, input, json } from '../../../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../../../modules/bookings/booking-rules.mjs';
import { getCurrentAdmin } from '../../../../../../modules/admin/admin.service';
import { recordCharges } from '../../../../../../modules/finance/finance.service';
export const PATCH = endpoint(async (request, context) => {
  const admin = await getCurrentAdmin();
  if (!admin) throw new BookingError('Admin access is required.', 403);
  return json({ earning: await recordCharges(BigInt(admin.id), (await context.params).id, await input(request)) });
});
