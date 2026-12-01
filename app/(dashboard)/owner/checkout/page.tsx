import {getCurrentSession} from "../../../../lib/session";
import { redirect } from "next/navigation";
import { confirmationData } from "../bookings/confirmation-loader";
import CheckoutClient from "./checkout-client";
export default async function Page({searchParams}:{searchParams:Promise<{bookingId?:string}>}) {
 const {bookingId}=await searchParams;if(!bookingId)redirect("/owner/bookings");
 const details=await confirmationData(bookingId),booking=details.booking;
 if(!booking.paymentSummary?.canCheckout)redirect("/owner/bookings/"+bookingId);
 const session=await getCurrentSession();
 return <CheckoutClient billingNames={{firstName:session?.firstName??"",lastName:session?.lastName??""}} paymentSummary={booking.paymentSummary} realBooking bookingId={bookingId} checkout={{services:booking.service,lines:booking.services,sitter:details.sitter,rating:"",pet:details.pet,dates:details.dates,subtotal:booking.pricing?.subtotal?"Rs. "+Number(booking.pricing.subtotal).toFixed(2):"Not available",serviceFee:"",tax:"",total:details.totalPrice}}/>;
}
