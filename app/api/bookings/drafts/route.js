import { createDraft } from "../../../../modules/bookings/booking.service";
import { endpoint,input,json,owner } from "../../../../modules/bookings/booking-http";
export const POST=endpoint(async request=>{
  const ownerId=await owner(),data=await input(request);
  return json(await createDraft(ownerId,data.sitterId),201);
});
