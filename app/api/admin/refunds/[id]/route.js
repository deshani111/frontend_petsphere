import { endpoint, input, json } from '../../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../../modules/bookings/booking-rules.mjs';
import { getCurrentAdmin } from '../../../../../modules/admin/admin.service';
import { finishRefund, failRefund, processRefund } from '../../../../../modules/finance/finance.service';
export const PATCH = endpoint(async (request, context) => {
  const admin = await getCurrentAdmin();
  if (!admin) throw new BookingError('Admin access is required.', 403);
  const body = await input(request), id = (await context.params).id;
  return json(body.status === 'FAILED' ? await failRefund(BigInt(admin.id), id, body.notes) : body.status === 'PROCESSING' ? await processRefund(BigInt(admin.id), id) : { refund: await finishRefund(BigInt(admin.id), id, body) });
});
