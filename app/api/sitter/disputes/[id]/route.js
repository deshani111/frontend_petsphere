import { endpoint, input, json } from '../../../../../modules/bookings/booking-http';
import { BookingError } from '../../../../../modules/bookings/booking-rules.mjs';
import { getCurrentSitter } from '../../../../../modules/sitter/sitter.service';
import { respondDispute } from '../../../../../modules/finance/finance.service';
export const PATCH = endpoint(async (request, context) => {
  const sitter = await getCurrentSitter();
  if (!sitter) throw new BookingError('Sitter access is required.', 403);
  return json(await respondDispute(sitter.sitter_id, (await context.params).id, (await input(request)).response));
});
