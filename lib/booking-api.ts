export type BookingServiceLine={id:string;name:string;price:string;unit:string;basis:string;quantity:number;petMultiplier:number;total:string;startsAt:string;endsAt:string};
export type BookingPet={id:string;name:string;species:string|null;breed:string|null;photo:string|null;age?:number|null;weight?:string|null;instructions:Record<string,string>|null};
export type BookingSitter={id:string;name:string;photo?:string|null;title?:string|null;address?:string|null;area?:string|null};
export type BookingPayment={id:string;amount:string;status:string;method:string|null;reference:string|null;invoiceNumber:string|null;date:string};
export type ApiBooking={
 id:string;status:string;startDate:string|null;endDate:string|null;amount:number;total:string;notes:string;createdAt:string;
 rejectionReason:string|null;decidedAt:string|null;dropOff:string|null;pickUp:string|null;
 pet:BookingPet;pets:BookingPet[];services:BookingServiceLine[];service:string;
 owner:{name:string;phone:string|null};sitter:BookingSitter|null;
 pricing?:{totalKnown:boolean;subtotal:string|null;matchesLines:boolean|null};
 payments?:BookingPayment[];
 paymentSummary?:{status:string;paid:string;refunded:string;outstanding:string|null;canCheckout:boolean};
 history?:{id:string;status:string;reason:string|null;at:string}[];
 cancellationReason?:string|null;
};
export type BookingView=Omit<ApiBooking,"pet"|"sitter"> & {
 bookingNumber:string;sitter:string;sitterDetails?:BookingSitter|null;pet:string;price:string;nights:number;initials:string;specialInstructions:string;location:string;
};
export type ConfirmationDetails={booking:ApiBooking;sitter:string;reference:string;service:string;pet:string;dates:string;totalPrice:string};
