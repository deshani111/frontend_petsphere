import { getOwnerBooking,formatBooking } from "../../../../modules/bookings/booking.service";
import { BookingError } from "../../../../modules/bookings/booking-rules.mjs";
import { endpoint,json,owner } from "../../../../modules/bookings/booking-http";
export const GET=endpoint(async (_,context)=>{
  const row=await getOwnerBooking(await owner(),(await context.params).id);
  if(!row)throw new BookingError("Booking not found.",404);
  return json({booking:formatBooking(row)});
});
