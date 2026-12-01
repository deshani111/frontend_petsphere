import { quote } from "../../../../modules/bookings/booking.service";
import { endpoint,input,json,owner } from "../../../../modules/bookings/booking-http";
export const POST=endpoint(async request=>{
  const ownerId=await owner(),body=await input(request);
  const result=await quote(ownerId,body.draftId,body.data);
  return json({lines:result.lines,total:result.total,fee:result.fee,currency:result.currency});
});
