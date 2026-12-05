import { endpoint, json } from '../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../modules/bookings/booking-rules.mjs';
import { getCurrentAdmin } from '../../../../modules/admin/admin.service';
import { adminFinance } from '../../../../modules/finance/finance.service';
export const GET = endpoint(async request => {
  if (!await getCurrentAdmin()) throw new BookingError('Admin access is required.', 403);
  const query = new URL(request.url).searchParams;
  return json(await adminFinance({ sitterId: query.get('sitterId'), payoutStatus: query.get('payoutStatus'), from: query.get('from'), to: query.get('to') }));
});
