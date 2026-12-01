import { getDraft,saveDraft } from "../../../../../modules/bookings/booking.service";
import { endpoint,input,json,owner } from "../../../../../modules/bookings/booking-http";
export const GET=endpoint(async (_,context)=>{
  const row=await getDraft(await owner(),(await context.params).id);
  return json({id:row.draft_id,data:row.data,version:row.version,sitterId:String(row.sitter_id),bookingId:row.booking_id?String(row.booking_id):null});
});
export const PATCH=endpoint(async (request,context)=>{
  const ownerId=await owner(),body=await input(request);
  return json(await saveDraft(ownerId,(await context.params).id,body.data,body.version));
});
