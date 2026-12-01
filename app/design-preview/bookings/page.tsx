import { notFound } from "next/navigation";
import { BookingDetailsView } from "../../(dashboard)/owner/bookings/[bookingId]/details-view";
import { OwnerSidebar } from "../../../components/owner-dashboard/owner-sidebar";
import { DashboardHeader } from "../../../components/owner-dashboard/dashboard-header";
import type { BookingView } from "../../../lib/booking-api";

export default function BookingDesignPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  const booking:BookingView={
    id:"preview",bookingNumber:"#PS1042",status:"confirmed",createdAt:"2026-11-17T10:00:00Z",
    startDate:"2026-12-12",endDate:"2026-12-15",dropOff:"09:00",pickUp:"17:00",amount:31500,total:"31500.00",price:"Rs. 31,500.00",nights:3,
    sitterDetails:{id:"sample",name:"Alex Morgan",address:"Sample address, Colombo 07, Sri Lanka",area:"Colombo",photo:null},
    paymentSummary:{status:"unpaid",paid:"0.00",refunded:"0.00",outstanding:"31500.00",canCheckout:true},payments:[],
    notes:JSON.stringify({behaviour:"Cooper enjoys a quiet introduction and a short walk in the evening.",health:"Fresh water throughout the day. Please avoid chicken treats.",emergency:"Message me if anything changes during their stay."}),
    specialInstructions:"",location:"Confirm with sitter",pet:"Cooper & Luna",service:"Boarding, Grooming",sitter:"Alex Morgan",initials:"AM",
    owner:{name:"Jamie Taylor",phone:null},rejectionReason:null,decidedAt:"2026-11-18T09:00:00Z",
    pets:[{id:"sample-1",name:"Cooper",species:"Dog",breed:"Golden Retriever",photo:"/marketplace-cooper.webp",instructions:{behaviour:"Loves fetch and an evening walk."}},{id:"sample-2",name:"Luna",species:"Dog",breed:"Beagle",photo:"/marketplace-luna.webp",instructions:{health:"Please keep meals at the usual times."}}],
    services:[{id:"sample-boarding",name:"Boarding",price:"8500.00",unit:"night",basis:"booking",quantity:3,petMultiplier:1,total:"25500.00",startsAt:"2026-12-12T03:30:00Z",endsAt:"2026-12-15T11:30:00Z"},{id:"sample-grooming",name:"Grooming",price:"3000.00",unit:"session",basis:"pet",quantity:1,petMultiplier:2,total:"6000.00",startsAt:"2026-12-13T04:30:00Z",endsAt:"2026-12-13T05:30:00Z"}]
  };
  return <div className="flex min-h-screen flex-col bg-[#fff8f7] lg:flex-row"><OwnerSidebar/><div className="min-w-0 flex-1"><DashboardHeader userName="Jamie Taylor"/><div className="border-b border-[#eedfdb] bg-[#fff1da] px-6 py-2 text-center text-xs text-[#866027]">Design preview · Sample booking data · Actions lead to the main app</div><BookingDetailsView booking={booking} preview/></div></div>;
}
