import { prisma } from "../../lib/prisma";
import { identifier,BookingError } from "../bookings/booking-rules.mjs";
import { getCurrentSession } from "../../lib/session";
export async function bookingChatActor(id) {
 const session=await getCurrentSession();
 if(!session||!["pet_owner","pet_sitter"].includes(session.role))throw new BookingError("Sign in to message about a booking.",401);
 const userId=BigInt(session.sub),bookingId=identifier(id);
 const booking=await prisma.booking.findFirst({
  where:{booking_id:bookingId,...(session.role==="pet_owner"?{pet_owner:{user_id:userId}}:{pet_sitter:{user_id:userId}})},
  include:{pet_owner:{select:{user_id:true}},pet_sitter:{select:{user_id:true}}}
 });
 if(!booking||!booking.pet_sitter)throw new BookingError("Booking conversation not found.",404);
 return {userId,bookingId,recipientId:session.role==="pet_owner"?booking.pet_sitter.user_id:booking.pet_owner.user_id};
}
export async function readBookingChat(actor,before) {
 const rows=await prisma.message.findMany({where:{booking_id:actor.bookingId,...(before?{message_id:{lt:identifier(before)}}:{})},orderBy:{message_id:"desc"},take:41});
 return {messages:rows.slice(0,40).reverse().map(row=>({id:String(row.message_id),text:row.message_text,mine:row.sender_id===actor.userId,seen:row.is_read,sentAt:row.sent_date})),before:rows.length>40?String(rows[39].message_id):null};
}
export async function sendBookingChat(actor,text) {
 if(typeof text!=="string"||!text.trim()||text.trim().length>2000)throw new BookingError("Enter a message up to 2,000 characters.");
 const message=await prisma.message.create({data:{booking_id:actor.bookingId,sender_id:actor.userId,receiver_id:actor.recipientId,message_text:text.trim()}});
 return {id:String(message.message_id),text:message.message_text,mine:true,seen:message.is_read,sentAt:message.sent_date};
}
