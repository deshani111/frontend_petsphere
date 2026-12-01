import { prisma } from "../../../../../lib/prisma";
import { bookingChatActor,readBookingChat,sendBookingChat } from "../../../../../modules/messaging/booking-chat.service";
import { identifier } from "../../../../../modules/bookings/booking-rules.mjs";
import { endpoint,json,input } from "../../../../../modules/bookings/booking-http";
export const GET=endpoint(async(request,context)=>json(await readBookingChat(await bookingChatActor((await context.params).id),new URL(request.url).searchParams.get("before"))));
export const POST=endpoint(async(request,context)=>{
 const actor=await bookingChatActor((await context.params).id);
 return json(await sendBookingChat(actor,(await input(request)).text),201);
});
export const PATCH=endpoint(async(request,context)=>{
 const actor=await bookingChatActor((await context.params).id),body=await input(request);
 await prisma.message.updateMany({where:{booking_id:actor.bookingId,receiver_id:actor.userId,message_id:{lte:identifier(body.through)},is_read:false},data:{is_read:true}});
 return json({ok:true});
});
