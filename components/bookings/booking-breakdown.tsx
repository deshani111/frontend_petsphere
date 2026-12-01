"use client";
import { CalendarDays, PawPrint } from "lucide-react";
import type { ApiBooking } from "../../lib/booking-api";
import { bookingMoney,bookingNotes,bookingTime } from "../../lib/booking-display";
export function BookingBreakdown({booking}:{booking:Pick<ApiBooking,"services"|"pets"|"notes"|"rejectionReason"|"decidedAt"|"cancellationReason">}){
 const shared=bookingNotes(booking.notes);
 return <section className="mb-5 rounded-[14px] border border-[#efdcda] bg-white p-4 text-sm">
   <h2 className="font-semibold">Requested care</h2>
   {booking.rejectionReason&&<p className="mt-2 text-[#a13d3f]">Rejection reason: {booking.rejectionReason}</p>}
   {booking.cancellationReason&&<p className="mt-2 text-[#a13d3f]">Cancellation reason: {booking.cancellationReason}</p>}
   <div className="mt-3 grid gap-3 sm:grid-cols-2">
    {booking.services.map(line=><div key={line.id} className="rounded-lg bg-[#fff8f7] p-3">
      <b className="flex items-center gap-2"><PawPrint size={14}/>{line.name}</b>
      <p>{line.quantity} {line.unit}{line.quantity!==1?"s":""} · {line.basis==="pet"?"per pet × "+line.petMultiplier:"per booking"}</p>
      <p>{bookingMoney(line.price)} / {line.unit}{line.basis==="pet"?" / pet":""}</p>
      <p className="flex items-start gap-1.5"><CalendarDays size={13} className="mt-1 shrink-0"/><span>{bookingTime(line.startsAt)} – {bookingTime(line.endsAt)} <small className="block">Sri Lanka time</small></span></p>
      <p className="mt-1 font-semibold">{bookingMoney(line.total)}</p>
    </div>)}
   </div>
   {!booking.services.length&&<p className="mt-3 text-xs text-[#88767a]">Service price and schedule snapshots are not available for this older booking.</p>}
   <h3 className="mt-5 font-semibold">Care instructions</h3>
   {shared.length?<dl className="mt-2 space-y-3">{shared.map(note=><div key={note.label}><dt className="text-xs font-medium text-[#59484d]">{note.label}</dt><dd className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#88767a]">{note.text}</dd></div>)}</dl>:<p className="mt-2 text-xs text-[#88767a]">No shared care instructions provided.</p>}
   {booking.pets.map(pet=>{const notes=bookingNotes(pet.instructions);return <div key={pet.id} className="mt-4 border-t border-[#f0e3df] pt-3"><b>{pet.name}’s care notes</b>{notes.length?<dl className="mt-2 space-y-2">{notes.map(note=><div key={note.label}><dt className="text-xs font-medium">{note.label}</dt><dd className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#88767a]">{note.text}</dd></div>)}</dl>:<p className="mt-1 text-xs text-[#88767a]">No additional instructions provided.</p>}</div>;})}
   {booking.decidedAt&&<p className="mt-4 text-xs">Decision recorded {bookingTime(booking.decidedAt)} · Sri Lanka time</p>}
 </section>;
}
