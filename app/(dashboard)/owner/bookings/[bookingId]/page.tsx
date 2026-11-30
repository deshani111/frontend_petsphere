"use client";
import { useParams } from "next/navigation";
import { useOwnerBooking } from "../use-owner-booking";
import { BookingDetailsView } from "./details-view";
export default function BookingDetailsPage() {
 const params=useParams<{bookingId:string}>();
 const {booking,error,retry}=useOwnerBooking(params?.bookingId??"");
 return <BookingDetailsView booking={booking} error={error} onRetry={retry}/>;
}
