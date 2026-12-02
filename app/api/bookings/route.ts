import { createOwnerBooking } from "../../../modules/bookings/booking.service";
import { endpoint, input, json, owner } from "../../../modules/bookings/booking-http";

export const POST = endpoint(async (request: Request) => {
  const ownerId = await owner();
  const booking = await createOwnerBooking(ownerId, await input(request));
  return json({ message: "Booking request created successfully.", bookingId: booking.bookingId }, 201);
});
