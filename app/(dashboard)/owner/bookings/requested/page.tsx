import { redirect } from "next/navigation";
import BookingConfirmation from "../booking-confirmation";
import { confirmationData } from "../confirmation-loader";
export default async function Page({searchParams}:{searchParams:Promise<{bookingId?:string}>}) {
 const {bookingId}=await searchParams;if(!bookingId)redirect("/owner/bookings");
 const details=await confirmationData(bookingId);
 return <BookingConfirmation details={details} confirmed={["confirmed","in_progress","completed"].includes(details.booking.status)} />;
}
