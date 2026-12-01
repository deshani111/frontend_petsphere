import { createOwnerBooking } from "../../../modules/bookings/booking.service";
import { endpoint,input,json,owner } from "../../../modules/bookings/booking-http";
export const POST=endpoint(async request=>json(await createOwnerBooking(await owner(),await input(request)),201));
