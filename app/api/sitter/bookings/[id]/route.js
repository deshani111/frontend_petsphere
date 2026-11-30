import { getCurrentSitter } from "../../../../../modules/sitter/sitter.service";
import { formatBooking,getSitterBooking,updateSitterBookingStatus } from "../../../../../modules/bookings/booking.service";
import { BookingError } from "../../../../../modules/bookings/booking-rules.mjs";
import { endpoint,input,json } from "../../../../../modules/bookings/booking-http";
async function sitter() {
  const user=await getCurrentSitter();if(!user)throw new BookingError("Sitter access is required.",401);return user;
}
export const GET=endpoint(async (_,context)=>{
  const user=await sitter(),booking=await getSitterBooking(user.sitter_id,(await context.params).id);
  if(!booking)throw new BookingError("Booking not found.",404);
  return json({booking:formatBooking(booking)});
});
export const PATCH=endpoint(async (request,context)=>{
  const user=await sitter(),body=await input(request);
  return json(await updateSitterBookingStatus(user.sitter_id,(await context.params).id,body.status,body.reason??""));
});
