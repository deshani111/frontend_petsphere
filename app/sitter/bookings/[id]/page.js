"use client";
import Link from "next/link";
import {BookingStatusBadge} from "../../../../components/bookings/booking-status-badge";
import Image from "next/image";
import { useParams } from "next/navigation";
import { BookingBreakdown } from "../../../../components/bookings/booking-breakdown";
import { BookingDecision } from "../../../../components/bookings/booking-decision";
import { BookingPayments } from "../../../../components/bookings/booking-payments";
import { BookingActivity } from "../../../../components/bookings/booking-activity";
import { useBookingDetails } from "../../../../components/bookings/use-booking-details";
import { bookingDate,bookingMoney } from "../../../../lib/booking-display";
import { ArrowLeft,PawPrint } from "lucide-react";
import styles from "../../page.module.css";
export default function BookingDetails() {
 const params=useParams();
 const {booking,error,retry}=useBookingDetails(typeof params?.id==="string"?params.id:"","sitter");
 return <div className={styles.page}><div className={styles.content}>
  <div className={styles.sectionHead}><h1 className={styles.title}>Booking Details</h1><Link href="/sitter/bookings" className={styles.filter} aria-label="Back to bookings"><ArrowLeft size={13}/></Link></div>
  {error&&<p role="alert" className={styles.error}>{error} <button onClick={retry} className="underline">Try again</button></p>}
  {booking?<section className={styles.stat} style={{maxWidth:600}}><div className={styles.statBody}>
    <p><strong>Booking #{booking.id}</strong></p>
    <p>Owner: {booking.owner.name}{booking.owner.phone?` · ${booking.owner.phone}`:""}</p>
    <div className="my-4 flex flex-wrap gap-3">{booking.pets.map(pet=><div key={pet.id} className="flex items-center gap-3 rounded-xl border border-[#eee2df] p-3"><span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#f7eee6] text-[#a38366]">{pet.photo?<Image src={pet.photo} alt={pet.name} fill sizes="48px" unoptimized/>:<PawPrint size={20}/>}</span><div><strong>{pet.name}</strong><p className="text-xs text-[#88767a]">{[pet.breed,pet.species,pet.age!=null?`${pet.age} years`:null,pet.weight?`${pet.weight} kg`:null].filter(Boolean).join(" · ")}</p></div></div>)}</div>
    <p>Service: {booking.service}</p>
    <p>Dates: {bookingDate(booking.startDate)} – {bookingDate(booking.endDate)}</p>
    <p className="my-3">Status: <BookingStatusBadge status={booking.status}/></p>
    <p>Total: {booking.pricing?.totalKnown===false?"Not available":bookingMoney(booking.total)}</p>
    <div className="mt-4"><BookingBreakdown booking={booking}/></div>
    <BookingDecision id={booking.id} status={booking.status} onChanged={retry}/>
    <Link href={"/sitter/messages?bookingId="+encodeURIComponent(booking.id)} className="mt-4 inline-block text-[#a13d3f] underline">Message owner</Link>
    <BookingPayments booking={booking}/><div className="mt-5"><BookingActivity booking={booking}/></div>
  </div></section>:!error&&<p className={styles.empty} role="status">Loading booking…</p>}
 </div></div>;
}
