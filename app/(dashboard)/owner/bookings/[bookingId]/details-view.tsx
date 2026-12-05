"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, LoaderCircle, Clock3, MessageCircle, PawPrint, ReceiptText, UserRound } from "lucide-react";
import { BookingStatusBadge } from "../../../../../components/bookings/booking-status-badge";
import { BookingActivity } from "../../../../../components/bookings/booking-activity";
import { BookingPayments } from "../../../../../components/bookings/booking-payments";
import { bookingDate } from "../../../../../lib/booking-display";
import { BookingLocation } from "../../../../../components/bookings/booking-location";
import { BookingBreakdown } from "../../../../../components/bookings/booking-breakdown";
import { DisputeForm } from "./dispute-form";
import type { BookingView } from "../../../../../lib/booking-api";
import styles from "./details.module.css";

const labels: Record<string,string> = {pending:"Awaiting response",confirmed:"Confirmed",in_progress:"Care in progress",completed:"Completed",rejected:"Rejected",cancelled:"Cancelled"};
const descriptions: Record<string,string> = {pending:"Your request has been sent. Your sitter will review the care details and respond.",confirmed:"Your sitter has accepted. You can message them to arrange the finer details.",in_progress:"Your pet’s care is underway. Stay in touch with your sitter for updates.",completed:"This booking is complete. Your care details are saved here for reference.",rejected:"Your sitter could not accept this request. You can find another sitter when you’re ready.",cancelled:"This booking has been cancelled. Contact your sitter if you have any questions."};
const money = (value:string) => "Rs. " + Number(value).toLocaleString("en-LK",{minimumFractionDigits:2,maximumFractionDigits:2});

function PetPhoto({photo,name}:{photo:string|null;name:string}) {
 const [failedSource,setFailedSource]=useState<string|null>(null);
 return <span className={styles.petPhoto}>{photo && failedSource!==photo ? <Image src={photo} alt={name} fill sizes="64px" unoptimized onError={()=>setFailedSource(photo)}/> : <span className={styles.petPlaceholder}><PawPrint size={23}/><small>No photo yet</small></span>}</span>;
}

export function BookingDetailsView({booking,error="",onRetry,preview=false}:{booking:BookingView|null;error?:string;onRetry?:()=>void;preview?:boolean}) {
  const bookingId=booking?.id??"";
  if(!booking)return <main className={styles.page}><Link href="/owner/bookings" className={styles.back}><ArrowLeft size={15}/> Back to bookings</Link><div className={styles.empty} role={error?"alert":"status"}>{error?<PawPrint size={28}/>:<LoaderCircle size={28} className="animate-spin" aria-hidden="true"/>}<h1>{error?"Unable to load booking":"Loading your booking…"}</h1><p>{error||"Getting your latest care details."}</p>{error&&onRetry&&<button onClick={onRetry} className={styles.secondary}>Try again</button>}</div></main>;
  const stopped=["rejected","cancelled"].includes(booking.status);
  const current=["pending","confirmed","in_progress","completed"].indexOf(booking.status);
  const checkout=booking.paymentSummary?.canCheckout??false;
  const sitter=booking.sitterDetails;
  const hasSitter=Boolean(sitter)||preview;
  const hasStay=booking.services.some(line=>["night","day"].includes(line.unit));
  const messageHref="/owner/messages?bookingId="+encodeURIComponent(bookingId);
  return <main className={styles.page}>
    <Link href="/owner/bookings" className={styles.back}><ArrowLeft size={15}/> My bookings</Link>
    <header className={styles.header}>
      <div><div className={styles.eyebrow}>YOUR PET’S NEXT CHAPTER</div><div className={styles.titleRow}><h1>Booking {booking.bookingNumber}</h1><BookingStatusBadge status={booking.status} label={labels[booking.status]||booking.status}/></div><p>Requested {bookingDate(booking.createdAt)} <span>·</span> Booked by {booking.owner.name}.</p></div>
      {hasSitter&&<Link href={messageHref} className={styles.primary}><MessageCircle size={16}/> Message sitter</Link>}
    </header>
    {error&&<p role="alert" className={styles.warning}>Could not refresh this booking: {error} {onRetry&&<button onClick={onRetry}>Retry</button>}</p>}
    <section className={styles.progress} aria-label="Booking progress">
      <div className={styles.statusIntro}><span className={styles.statusIcon}>{stopped?<Clock3 size={19}/>:<PawPrint size={19}/>}</span><div><h2>{labels[booking.status]||booking.status}</h2><p>{descriptions[booking.status]}</p></div></div>
      {!stopped&&<ol className={styles.steps}>{["Requested","Confirmed","In progress","Completed"].map((step,index)=><li key={step} className={index<=current?styles.reached:""} aria-current={index===current?"step":undefined}><span>{index<current?<Check size={13}/>:index+1}</span><strong>{step}</strong></li>)}</ol>}
    </section>
    <div className={styles.columns}>
      <div className={styles.main}>
        <section className={styles.card}>
          <div className={styles.sectionTitle}><span className={styles.icon}><CalendarDays size={18}/></span><div><h2>Your care at a glance</h2><p>{hasStay?"Dates and times for your sitting or boarding stay.":"Your selected session dates."}</p></div></div>
          {hasStay
            ? <div className={styles.dates}><div><span>START DATE</span><strong>{bookingDate(booking.startDate)}</strong>{booking.dropOff&&<small>Drop-off · {booking.dropOff}</small>}</div><ArrowRight size={19}/><div><span>END DATE</span><strong>{bookingDate(booking.endDate)}</strong>{booking.pickUp&&<small>Pick-up · {booking.pickUp}</small>}</div></div>
            : <div className={styles.dates}><div><span>SESSION DATES</span><strong>{booking.startDate===booking.endDate?bookingDate(booking.startDate):`${bookingDate(booking.startDate)} – ${bookingDate(booking.endDate)}`}</strong></div></div>}
          <div className={styles.petList}>{booking.pets.map(pet=><div className={styles.pet} key={pet.id}><PetPhoto photo={pet.photo} name={pet.name}/><div><strong>{pet.name}</strong><small>{[pet.breed,pet.species].filter(Boolean).join(" · ")||"Your companion"}</small>{(pet.age!=null||pet.weight)&&<small>{[pet.age!=null?`${pet.age} ${pet.age===1?"year":"years"}`:null,pet.weight?`${pet.weight} kg`:null].filter(Boolean).join(" · ")}</small>}</div></div>)}</div>
        </section>
        <div className={styles.breakdown}><BookingBreakdown booking={booking}/></div>
        <BookingLocation address={sitter?.address} area={sitter?.area} name={sitter?.name} demo={preview}/>
        <BookingActivity booking={booking}/>
      </div>
      <aside className={styles.aside}>
        <section className={styles.card}>
          <div className={styles.sectionTitle}><span className={styles.icon}><ReceiptText size={18}/></span><div><h2>Booking summary</h2><p>Your saved booking price.</p></div></div>
          <div className={styles.priceLines}>{booking.services.map(line=><div key={line.id}><div><strong>{line.name}</strong><small>{line.quantity} {line.unit}{line.quantity===1?"":"s"}{line.basis==="pet"?` × ${line.petMultiplier} pets`:" · per booking"}</small></div><b>{money(line.total)}</b></div>)}</div>
          {booking.pricing?.subtotal&&<p className={styles.summaryNote}>Service subtotal <strong className="float-right">{money(booking.pricing.subtotal)}</strong></p>}
          {booking.pricing?.matchesLines===false&&<p className={styles.warning}>The stored total differs from the available service snapshots. The booking total below is authoritative; a separate fee or adjustment breakdown was not saved.</p>}
          {!booking.services.length&&<p className={styles.summaryNote}>{booking.service} · Itemized prices were not saved for this booking.</p>}
          <div className={styles.total}><span>Total amount<small>LKR · Sri Lankan Rupees</small></span><strong>{booking.pricing?.totalKnown===false?"Not available":money(booking.total)}</strong></div>
          {checkout?<Link href={"/owner/checkout?bookingId="+encodeURIComponent(bookingId)} className={styles.checkout}>View checkout <ArrowRight size={16}/></Link>:<p className={styles.summaryNote}>{booking.status==="pending"?"Your sitter’s response will appear here once they review your request.":"This total reflects the services saved with your booking."}</p>}
          <BookingPayments booking={booking}/>
          {!preview && <DisputeForm booking={booking}/>}
        </section>
        <section className={styles.card}><div className={styles.sectionTitle}><span className={styles.icon}><UserRound size={18}/></span><div><h2>Your sitter</h2><p>Keep the conversation going.</p></div></div><div className={styles.sitter}><span className={styles.sitterPhoto}>{sitter?.photo?<Image src={sitter.photo} alt={booking.sitter} fill sizes="44px" unoptimized/>:booking.initials}</span><div><strong>{booking.sitter}</strong><small>{sitter?.title||(hasSitter?"Assigned to this booking":"No sitter assigned yet")}</small></div></div>{hasSitter&&<Link href={messageHref} className={styles.secondary}><MessageCircle size={15}/> Send a message <ArrowRight size={14}/></Link>}<p className={styles.contactNote}>Discuss arrival, care routines, or any changes directly with your sitter.</p></section>
      </aside>
    </div>
  </main>;
}
