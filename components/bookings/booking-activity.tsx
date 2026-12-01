import type { ApiBooking } from "../../lib/booking-api";
import { bookingStatusLabel,bookingTime } from "../../lib/booking-display";
export function BookingActivity({booking}:{booking:Pick<ApiBooking,"history"|"createdAt">}){
 const entries=booking.history??[];
 return <section className="rounded-2xl border border-[#eee2df] bg-white p-6"><h2 className="text-sm font-semibold">Booking activity</h2><ol className="mt-4 space-y-4">{entries.length?entries.map(entry=><li key={entry.id} className="border-l-2 border-[#ead6d1] pl-3"><strong className="text-xs font-medium">{bookingStatusLabel[entry.status]??entry.status.replace(/_/g," ")}</strong><p className="mt-1 text-[11px] text-[#97878a]">{bookingTime(entry.at)} · Sri Lanka time</p>{entry.reason&&<p className="mt-1 whitespace-pre-wrap text-xs text-[#88767a]">{entry.reason}</p>}</li>):<li><strong className="text-xs font-medium">Booking created</strong><p className="mt-1 text-[11px] text-[#97878a]">{bookingTime(booking.createdAt)} · Sri Lanka time</p></li>}</ol></section>;
}
