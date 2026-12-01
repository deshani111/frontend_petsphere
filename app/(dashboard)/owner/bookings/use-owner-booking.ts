"use client";
import { useBookingDetails } from "../../../../components/bookings/use-booking-details";
import type { BookingView } from "../../../../lib/booking-api";
export function useOwnerBooking(bookingId:string){
 const {booking:row,error,retry}=useBookingDetails(bookingId);
 const booking:BookingView|null=row?{...row,bookingNumber:"#"+row.id,sitter:row.sitter?.name??"No sitter assigned",sitterDetails:row.sitter,pet:row.pet.name,price:row.pricing?.totalKnown===false?"Not available":"Rs. "+Number(row.total).toFixed(2),nights:row.startDate&&row.endDate?Math.round((+new Date(row.endDate)-+new Date(row.startDate))/86400000):0,initials:row.sitter?.name?.split(/\s+/).map(name=>name[0]).slice(0,2).join("")??"—",specialInstructions:row.notes,location:row.sitter?.address??row.sitter?.area??"Location not provided"}:null;
 return {booking,error,retry};
}
