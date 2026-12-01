import { options } from "../../../../modules/bookings/booking.service";
import { endpoint,json,owner } from "../../../../modules/bookings/booking-http";
export const GET=endpoint(async request=>{
  await owner();return json(await options(new URL(request.url).searchParams.get("sitterId")));
});
