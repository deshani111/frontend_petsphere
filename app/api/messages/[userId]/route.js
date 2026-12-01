import { endpoint,json,input } from "../../../../modules/bookings/booking-http";
import { inboxActor,readDirectMessages,sendDirectMessage,markDirectRead } from "../../../../modules/messaging/messaging.service";
export const GET=endpoint(async(request,context)=>json(await readDirectMessages(await inboxActor(),(await context.params).userId,new URL(request.url).searchParams.get("before"))));
export const POST=endpoint(async(request,context)=>json(await sendDirectMessage(await inboxActor(),(await context.params).userId,(await input(request)).text),201));
export const PATCH=endpoint(async(request,context)=>{await markDirectRead(await inboxActor(),(await context.params).userId,(await input(request)).through);return json({ok:true});});
