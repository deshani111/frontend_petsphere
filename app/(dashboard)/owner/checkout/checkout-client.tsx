"use client";

import { PayHereButton } from "../../../../components/bookings/payhere-button";
import Link from "next/link";

type CheckoutSummary={services?:string;lines?:{id:string;name:string;total:string;quantity:number;unit:string}[];sitter:string;rating:string;pet:string;dates:string;subtotal:string;serviceFee:string;tax:string;total:string};

export default function CheckoutClient({checkout,bookingId="",paymentSummary,billingNames}:{checkout:CheckoutSummary;realBooking?:boolean;billingNames?:{firstName:string;lastName:string};bookingId?:string;paymentSummary?:{paid:string;outstanding:string|null}}) {

  return (
    <div className="min-h-[calc(100vh-60px)] bg-[#fffafa] font-[Inter,Arial,sans-serif] text-[#2d2526]">
        <div className="mx-auto max-w-[1060px] px-5 py-8 md:px-8 md:py-10">
          <Link href={bookingId?"/owner/bookings/"+bookingId:"/owner/bookings"} className="mb-6 flex items-center gap-2 text-[22px] font-bold tracking-[-.5px] text-[#2d2526]"><span className="text-[26px] font-normal">←</span>Checkout</Link>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)]">
            <section className="rounded-[12px] border border-[#f0d5d2] bg-white p-4 shadow-[0_3px_14px_rgba(68,38,39,.03)]">
              <h2 className="m-0 text-[16px] font-bold">Order Summary</h2>
              <div className="mt-4 flex gap-3 rounded-[9px] bg-[#fff0ee] p-3"><div className="grid h-[58px] w-[52px] shrink-0 place-items-center rounded-[5px] bg-[#d9c29e] text-[25px]">{checkout.sitter.split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join("")}</div><div><small className="block text-[8px] uppercase text-[#A13D3F]">Service · {checkout.services||"Pet care"}</small><strong className="mt-1 block text-[12px]">{checkout.sitter}</strong><span className="text-[9px] text-[#66595a]">★ {checkout.rating}</span></div></div>
              <div className="mt-4 flex justify-between border-b border-[#eadedc] pb-4 text-[9px]"><div><strong className="mb-1 block text-[10px]">♣ Pet</strong><span>{checkout.pet}</span></div><div className="text-right"><strong className="mb-1 block text-[10px]">▣ Dates</strong><span>{checkout.dates}</span></div></div>
              {checkout.lines?.map(line=><p key={line.id} className="mt-3 flex justify-between gap-2 text-xs text-[#66595a]"><span>{line.name} · {line.quantity} {line.unit}</span><span>Rs. {Number(line.total).toFixed(2)}</span></p>)}<div className="grid gap-3 py-4 text-[10px] text-[#66595a]"><p className="m-0 flex justify-between"><span>Subtotal</span><span>{checkout.subtotal}</span></p>{checkout.serviceFee&&<p className="m-0 flex justify-between"><span>Service Fee</span><span>{checkout.serviceFee}</span></p>}{checkout.tax&&<p className="m-0 flex justify-between"><span>Tax</span><span>{checkout.tax}</span></p>}</div>
              <div className="flex items-center justify-between border-t border-[#eadedc] pt-4"><strong className="text-[13px]">Total</strong><strong className="text-[25px] text-[#A13D3F]">{checkout.total}</strong></div>
              {paymentSummary&&<div className="mt-3 grid gap-2 text-xs text-[#66595a]"><p className="flex justify-between"><span>Amount paid</span><span>Rs. {Number(paymentSummary.paid).toFixed(2)}</span></p>{paymentSummary.outstanding!==null&&<p className="flex justify-between"><strong>Outstanding balance</strong><strong>Rs. {Number(paymentSummary.outstanding).toFixed(2)}</strong></p>}</div>}
            </section>

            <section className="rounded-[12px] border border-[#f0d5d2] bg-white p-4 shadow-[0_3px_14px_rgba(68,38,39,.03)]">
              <h2 className="m-0 text-[16px] font-bold">Payment Method</h2>
              <PayHereButton bookingId={bookingId} billingNames={billingNames}/>
            </section>
          </div>
        </div>
    </div>
  );
}
