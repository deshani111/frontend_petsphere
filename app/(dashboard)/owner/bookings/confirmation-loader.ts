import { getCurrentOwnerId } from "../../../../lib/session";
import { formatBooking,getOwnerBooking } from "../../../../modules/bookings/booking.service";
import { notFound } from "next/navigation";
export async function confirmationData(id:string) {
 const ownerId=await getCurrentOwnerId();if(!ownerId)notFound();
 let row;
 try{row=await getOwnerBooking(ownerId,id);}catch{notFound();}
 if(!row)notFound();
 const booking=formatBooking(row);
 return {booking,sitter:booking.sitter?.name??"Awaiting sitter",reference:"#"+booking.id,service:booking.service,pet:booking.pet.name,dates:[booking.startDate?.slice(0,10),booking.endDate?.slice(0,10)].filter(Boolean).join(" – "),totalPrice:"Rs. "+Number(booking.total).toFixed(2)};
}
