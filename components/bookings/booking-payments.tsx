"use client";
import {usePathname} from "next/navigation";
import Link from "next/link";
import type { ApiBooking } from "../../lib/booking-api";
import { bookingMoney,bookingTime } from "../../lib/booking-display";
const labels:Record<string,string>={unpaid:"Unpaid",paid:"Paid",completed:"Paid",partially_paid:"Partially paid",pending:"Pending",processing:"Processing",failed:"Failed",refunded:"Refunded"};
export function BookingPayments({booking}:{booking:Pick<ApiBooking,"paymentSummary"|"payments">}){
 const path=usePathname();
 const summary=booking.paymentSummary;
 if(!summary)return <p className="mt-4 text-xs text-[#88767a]">Payment information not available.</p>;
 return <section className="mt-5 border-t border-[#eee2df] pt-4" aria-label="Payment details"><h3 className="text-xs font-semibold text-[#403335]">Payment details <span className="ml-2 rounded-full bg-[#f5eeea] px-2 py-1 text-[10px] font-medium">{labels[summary.status]??summary.status.replace(/_/g," ")}</span></h3><dl className="mt-4 grid gap-2 text-xs text-[#88767a]"><div className="flex justify-between gap-3"><dt>Amount paid</dt><dd>{bookingMoney(summary.paid)}</dd></div>{Number(summary.refunded)>0&&<div className="flex justify-between gap-3"><dt>Refunded</dt><dd>{bookingMoney(summary.refunded)}</dd></div>}{summary.outstanding!==null&&<div className="flex justify-between gap-3"><dt>Outstanding balance</dt><dd>{bookingMoney(summary.outstanding)}</dd></div>}</dl>
 {(booking.payments??[]).map(payment=><div key={payment.id} className="mt-4 rounded-lg bg-[#fff8f6] p-3 text-[11px] leading-relaxed text-[#88767a]"><p className="flex justify-between gap-2"><strong className="font-medium text-[#59484d]">{labels[payment.status]??payment.status.replace(/_/g," ")}</strong><span>{bookingMoney(payment.amount)}</span></p><p className="mt-1">Recorded {bookingTime(payment.date)}</p>{payment.method&&<p>Method: {payment.method}</p>}{payment.reference&&<p className="break-all">Reference: {payment.reference}</p>}{payment.invoiceNumber&&<p className="break-all">Invoice reference: {payment.invoiceNumber} {path.startsWith("/owner/")&&["paid","completed"].includes(payment.status)&&<Link className="underline" href={"/owner/payments/"+payment.invoiceNumber}>View invoice</Link>}</p>}</div>)}
 {!booking.payments?.length&&<p className="mt-3 text-[11px] leading-relaxed text-[#97878a]">No payment recorded for this booking.</p>}
 </section>;
}
