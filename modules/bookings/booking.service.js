import {readPetPolicy,evaluatePet} from "../../lib/booking-eligibility";
import { prisma } from "../../lib/prisma";
import { BookingError, calculateLines, cents, money, clock, exceedsCapacity, identifier, instant, sanitizeDraft, unitOf, uuid } from "./booking-rules.mjs";

export const BOOKING_STATUSES = ["pending","confirmed","in_progress","completed","cancelled","rejected"];
export const BOOKING_TRANSITIONS = { pending:["confirmed","rejected","cancelled"],confirmed:["in_progress","cancelled"],in_progress:["completed"],completed:[],rejected:[],cancelled:[] };
export const isValidBookingStatus = (value) => BOOKING_STATUSES.includes(value);
export const bookingInclude = {
  pet:true, service_type:true,
  pet_sitter:{select:{sitter_id:true,profile_image:true,professional_title:true,address:true,service_area:true,users:{select:{first_name:true,last_name:true}}}},
  pet_owner:{select:{users:{select:{user_id:true,first_name:true,last_name:true,phone_number:true}}}},
  payment:{select:{payment_id:true,amount:true,status:true,payment_method:true,transaction_ref:true,invoice_number:true,payment_date:true,gateway_order_id:true},orderBy:[{payment_date:"desc"},{payment_id:"desc"}]},
  status_history:{orderBy:[{created_at:"asc"},{history_id:"asc"}]},
  booking_services:{orderBy:{booking_service_id:"asc"}},
  booking_pets:{include:{pet:true},orderBy:{pet_id:"asc"}},
};
const serial = (value) => JSON.parse(JSON.stringify(value,(_,v)=>typeof v==="bigint"?String(v):v));
export function formatBooking(row) {
  const pets = row.booking_pets?.length ? row.booking_pets.map((item)=>({id:String(item.pet_id),name:item.pet.pet_name,species:item.pet.species,breed:item.pet.breed,photo:item.pet.photo,age:item.pet.age,weight:item.pet.weight_kg?.toString()??null,instructions:item.instructions})) :
    [{id:String(row.pet_id),name:row.pet.pet_name,species:row.pet.species,breed:row.pet.breed,photo:row.pet.photo,age:row.pet.age,weight:row.pet.weight_kg?.toString()??null,instructions:null}];
  const services = row.booking_services?.map((line)=>({id:String(line.service_type_id),name:line.service_name,price:line.unit_price.toString(),unit:line.pricing_unit,basis:line.pricing_basis,quantity:line.quantity,petMultiplier:line.pet_multiplier,total:line.line_total.toString(),startsAt:line.starts_at,endsAt:line.ends_at})) ?? [];
  const payments=(row.payment??[]).map(p=>({id:String(p.payment_id),amount:p.amount.toString(),status:p.status,method:p.payment_method,reference:p.transaction_ref,invoiceNumber:p.invoice_number,date:p.payment_date}));
  const paid=payments.filter(p=>["paid","completed"].includes(p.status)).reduce((sum,p)=>sum+cents(p.amount),0);
  const refunded=payments.filter(p=>p.status==="refunded").reduce((sum,p)=>sum+cents(p.amount),0);
  const totalKnown=row.total_amount!==null&&row.total_amount!==undefined;
  const total=totalKnown?cents(row.total_amount):null;
  const subtotal=services.length?services.reduce((sum,line)=>sum+cents(line.total),0):null;
  const status=total!==null&&paid>=total&&paid>0?"paid":paid>0?"partially_paid":payments[0]?.status??"unpaid";
  const history=(row.status_history??[]).map(h=>({id:String(h.history_id),status:h.status,reason:h.reason,at:h.created_at}));
  return serial({
    pricing:{totalKnown,subtotal:subtotal===null?null:money(subtotal),matchesLines:subtotal===null||total===null?null:subtotal===total},
    payments,paymentSummary:{status,paid:money(paid),refunded:money(refunded),outstanding:total===null?null:money(Math.max(0,total-paid)),canCheckout:total!==null&&total>paid&&["confirmed","in_progress"].includes(row.status)&&status!=="refunded"&&!row.payment.some(p=>["processing","refunded"].includes(p.status)||(p.status==="pending"&&!p.gateway_order_id))},
    history,cancellationReason:row.status==="cancelled"?[...history].reverse().find(h=>h.status==="cancelled")?.reason??null:null,
    id:String(row.booking_id),status:row.status,startDate:row.start_date,endDate:row.end_date,
    amount:Number(row.total_amount??0),total:row.total_amount?.toString()??"0",notes:row.notes??"",
    rejectionReason:row.rejection_reason,decidedAt:row.decided_at,dropOff:row.drop_off,pickUp:row.pick_up,createdAt:row.created_at,
    pet:{...pets[0],name:pets.map(p=>p.name).join(", ")},pets,services,
    service:services.length?services.map(s=>s.name).join(", "):row.service_type?.name??"Pet care",
    owner:{name:[row.pet_owner.users.first_name,row.pet_owner.users.last_name].join(" "),phone:row.pet_owner.users.phone_number},
    sitter:row.pet_sitter?{id:String(row.sitter_id),name:[row.pet_sitter.users.first_name,row.pet_sitter.users.last_name].join(" "),photo:row.pet_sitter.profile_image,title:row.pet_sitter.professional_title,area:row.pet_sitter.service_area,address:["confirmed","in_progress","completed"].includes(row.status)?row.pet_sitter.address:null}:null,
  });
}
export async function sitterOfferings(sitterId, tx=prisma) {
  const sitter=await tx.pet_sitter.findUnique({where:{sitter_id:identifier(sitterId)},include:{users:{select:{first_name:true,last_name:true,role:true}},pet_sitter_service:{where:{is_active:true},include:{service_type:true},orderBy:{service_type_id:"asc"}}}});
  if(!sitter || sitter.users.role!=="pet_sitter" || !sitter.is_verified || !sitter.is_available) throw new BookingError("This sitter is not available for bookings.",409);
  return sitter;
}
export async function options(sitterId) {
  const sitter=await sitterOfferings(sitterId);
  const catalog=await prisma.service_type.findMany({orderBy:{service_type_id:"asc"}});
  const [weekly,blocked]=await Promise.all([prisma.sitter_availability.findMany({where:{sitter_id:sitter.sitter_id}}),prisma.sitter_unavailable_date.findMany({where:{sitter_id:sitter.sitter_id,unavailable_date:{gte:new Date(new Date().toISOString().slice(0,10))}}})]);
  return {sitter:{id:String(sitter.sitter_id),name:sitter.users.first_name+" "+sitter.users.last_name},petPolicy:readPetPolicy(sitter.pet_preferences),availability:{weekly:weekly.map(r=>({weekday:r.weekday,start_time:r.start_time,end_time:r.end_time,is_available:r.is_available})),blocked:blocked.map(d=>d.unavailable_date.toISOString().slice(0,10))},services:catalog.map(service=>{
    const row=sitter.pet_sitter_service.find(r=>r.service_type_id===service.service_type_id),bookable=!!row&&!!unitOf(row.pricing_unit)&&["booking","pet"].includes(row.pricing_basis);
    return {id:String(service.service_type_id),name:service.name,description:service.description??"",price:row?.price.toString()??null,unit:row?unitOf(row.pricing_unit):null,basis:row?.pricing_basis??"booking",duration:row?.duration_minutes??60,bookable,reason:!row?"This sitter doesn't provide this service.":!bookable?"This service is not configured for booking.":""};
  }),boardingCapacity:sitter.boarding_capacity,appointmentCapacity:sitter.appointment_capacity};
}
export async function getDraft(ownerId,id,tx=prisma) {
  const row=await tx.booking_draft.findFirst({where:{draft_id:uuid(id),owner_id:ownerId}});
  if(!row) throw new BookingError("Booking draft not found.",404);
  if(!row.booking_id && row.expires_at<new Date()) throw new BookingError("This booking draft expired. Please start again.",410);
  return row;
}
export async function createDraft(ownerId,sitterId) {
  const sitter=await sitterOfferings(sitterId);
  const owner=await prisma.pet_owner.findUnique({where:{owner_id:ownerId},select:{user_id:true}});
  if(!owner||owner.user_id===sitter.user_id) throw new BookingError("You cannot book your own account.",403);
  const row=await prisma.booking_draft.create({data:{owner_id:ownerId,sitter_id:sitter.sitter_id,data:sanitizeDraft({}),expires_at:new Date(Date.now()+86400000)}});
  return {id:row.draft_id,data:row.data,version:row.version,sitterId:String(row.sitter_id)};
}
export async function saveDraft(ownerId,id,input,version) {
  await getDraft(ownerId,id);
  if(!Number.isInteger(version)||version<0) throw new BookingError("Invalid draft version.");
  const data=sanitizeDraft(input);
  const updated=await prisma.booking_draft.updateMany({where:{draft_id:uuid(id),owner_id:ownerId,version,booking_id:null,expires_at:{gt:new Date()}},data:{data,version:{increment:1}}});
  if(!updated.count) throw new BookingError("This draft changed in another tab. Reload before continuing.",409);
  return {data,version:version+1};
}
async function validateAvailability(tx,sitter,lines,petCount,exclude=null) {
  const [weekly]=await Promise.all([tx.sitter_availability.findMany({where:{sitter_id:sitter.sitter_id}})]);
  for(const line of lines) {
    const first=new Date(line.startsAt), last=new Date(line.endsAt),days=[];
    const start=new Date(new Date(+first+330*60000).toISOString().slice(0,10)+"T00:00:00Z");
    const end=new Date(new Date(+last+330*60000).toISOString().slice(0,10)+"T00:00:00Z");
    for(let d=new Date(start); d<=end; d.setUTCDate(d.getUTCDate()+1))days.push(new Date(d));
    const blocked=await tx.sitter_unavailable_date.count({where:{sitter_id:sitter.sitter_id,unavailable_date:{in:days}}});
    if(blocked)throw new BookingError("The sitter is unavailable on a selected date.",409);
    for(const day of days) {
      const rule=weekly.find(r=>r.weekday===day.getUTCDay());
      if(weekly.length && !rule?.is_available)throw new BookingError("The sitter does not work on a selected day.",409);
      if(rule && !line.overnight) {
        const opening=instant(day.toISOString().slice(0,10),rule.start_time),closing=instant(day.toISOString().slice(0,10),rule.end_time);
        if(first<opening||last>closing)throw new BookingError("An appointment is outside the sitter's working hours.",409);
      }
      if(rule && line.overnight && (+day===+start||+day===+end)) {
        const minutes=clock(new Date((+day===+start?+first:+last)+330*60000).toISOString().slice(11,16));
        if(minutes<clock(rule.start_time)||minutes>clock(rule.end_time))throw new BookingError("Drop-off and pick-up must be within working hours.",409);
      }
    }
  }
  const min=new Date(Math.min(...lines.map(l=>+new Date(l.startsAt)))), max=new Date(Math.max(...lines.map(l=>+new Date(l.endsAt))));
  const existing=await tx.booking.findMany({where:{sitter_id:sitter.sitter_id,status:{in:["confirmed","in_progress"]},...(exclude?{booking_id:{not:exclude}}:{}),
    start_date:{lte:new Date(+max+86400000)},OR:[{end_date:{gte:new Date(+min-86400000)}},{end_date:null}]},
    include:{booking_services:true,booking_pets:true,service_type:true}});
  const intervals=[];
  for(const row of existing) {
    if(row.booking_services.length) {
      const stays=row.booking_services.filter(l=>["night","day"].includes(l.pricing_unit));
      if(stays.length)intervals.push({kind:"stay",start:Math.min(...stays.map(l=>+l.starts_at)),end:Math.max(...stays.map(l=>+l.ends_at)),weight:row.booking_pets.length||1});
      intervals.push(...row.booking_services.filter(l=>!["night","day"].includes(l.pricing_unit)).map(l=>({kind:"visit",start:+l.starts_at,end:+l.ends_at,weight:1})));
    } else if(row.start_date) {
      intervals.push({kind:row.service_type?.name?.toLowerCase()==="boarding"?"stay":"visit",start:+row.start_date-330*60000,end:+(row.end_date??row.start_date)+86400000-330*60000,weight:1});
    }
  }
  const wanted=[];
  const stays=lines.filter(l=>l.overnight);
  if(stays.length)wanted.push({kind:"stay",start:Math.min(...stays.map(l=>+new Date(l.startsAt))),end:Math.max(...stays.map(l=>+new Date(l.endsAt))),weight:petCount});
  wanted.push(...lines.filter(l=>!l.overnight).map(l=>({kind:"visit",start:l.startsAt,end:l.endsAt,weight:1})));
  for(const item of wanted) {
    const all=[...intervals,...wanted].filter(i=>i.kind===item.kind&&+new Date(i.start)<+new Date(item.end)&&+new Date(i.end)>+new Date(item.start))
      .map(i=>({...i,start:Math.max(+new Date(i.start),+new Date(item.start)),end:Math.min(+new Date(i.end),+new Date(item.end))}));
    if(exceedsCapacity(all,item.kind==="stay"?sitter.boarding_capacity:sitter.appointment_capacity))throw new BookingError(item.kind==="stay"?"The sitter's pet capacity is exceeded.":"An appointment conflicts with the sitter's schedule.",409);
  }
}
export async function quote(ownerId,draftId,input,tx=prisma,availability=true) {
  const row=await getDraft(ownerId,draftId,tx),draft=sanitizeDraft(input??row.data);
  const sitter=await sitterOfferings(String(row.sitter_id),tx);
  const pets=await tx.pet.findMany({where:{owner_id:ownerId,pet_id:{in:draft.petIds.map(identifier)}},select:{pet_id:true,pet_name:true,species:true,breed:true,age:true,weight_kg:true}});
  if(pets.length!==draft.petIds.length)throw new BookingError("One of the selected pets does not belong to your account.",403);
  const unavailable=draft.serviceIds.filter(id=>!sitter.pet_sitter_service.some(s=>String(s.service_type_id)===id&&unitOf(s.pricing_unit)&&["booking","pet"].includes(s.pricing_basis)));
  if(unavailable.length){const error=new BookingError("A selected service is not offered by this sitter.",409);error.fields={services:unavailable.map(serviceId=>({serviceId,reasonCode:"SERVICE_UNAVAILABLE"}))};throw error;}
  const failures=pets.map(p=>({petId:String(p.pet_id),...evaluatePet(p,readPetPolicy(sitter.pet_preferences))})).filter(p=>!p.eligible);
  if(failures.length){const error=new BookingError(failures.map(p=>p.reasonMessage).join(" "),409);error.fields={pets:failures};throw error;}
  const result=calculateLines(draft,sitter.pet_sitter_service);
  if(availability)await validateAvailability(tx,sitter,result.lines,draft.petIds.length);
  return {...result,draft};
}
export async function createOwnerBooking(ownerId,input) {
  const draftId=uuid(input.draftId);
  return prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT draft_id FROM booking_draft WHERE draft_id = ${draftId}::uuid AND owner_id = ${ownerId} FOR UPDATE`;
    const row=await getDraft(ownerId,draftId,tx);
    if(row.booking_id)return {bookingId:String(row.booking_id)};
    await tx.$queryRaw`SELECT sitter_id FROM pet_sitter WHERE sitter_id = ${row.sitter_id} FOR UPDATE`;
    const {draft,lines,total}=await quote(ownerId,draftId,row.data,tx);
    const sitter=await tx.pet_sitter.findUnique({where:{sitter_id:row.sitter_id},select:{user_id:true}});
    const booking=await tx.booking.create({data:{
      owner_id:ownerId,sitter_id:row.sitter_id,request_key:draftId,pet_id:identifier(draft.petIds[0]),service_type_id:identifier(draft.serviceIds[0]),
      start_date:new Date(draft.startDate+"T00:00:00Z"),end_date:new Date((draft.endDate??draft.startDate)+"T00:00:00Z"),drop_off:draft.dropOff,pick_up:draft.pickUp,
      notes:JSON.stringify(draft.notes),status:"pending",total_amount:total,
      booking_pets:{create:draft.petIds.map(id=>({pet_id:identifier(id),instructions:draft.petNotes[id]??{}}))},
      booking_services:{create:lines.map(l=>({service_type_id:identifier(l.serviceId),service_name:l.name,unit_price:l.price,pricing_unit:l.unit,pricing_basis:l.basis,quantity:l.quantity,pet_multiplier:l.petMultiplier,line_total:l.total,starts_at:new Date(l.startsAt),ends_at:new Date(l.endsAt)}))},
      status_history:{create:{status:"pending"}},
    }});
    await tx.booking_draft.update({where:{draft_id:draftId},data:{booking_id:booking.booking_id}});
    await tx.notification.create({data:{user_id:sitter.user_id,type:"booking_request",message:"New booking request #"+booking.booking_id,link:"/sitter/bookings/"+booking.booking_id}});
    return {bookingId:String(booking.booking_id)};
  },{timeout:20000});
}
export async function listOwnerBookings(ownerId) {
  return prisma.booking.findMany({where:{owner_id:ownerId},include:bookingInclude,orderBy:{booking_id:"desc"}});
}

export async function createOwnerBooking(ownerId, input, idempotencyKey) {
  const service = typeof input.service === "string" ? input.service.toLowerCase() : "";
  const petId = parseId(input.petId);
  const startDate = parseDate(input.startDate);
  const endDate = input.endDate ? parseDate(input.endDate) : null;
  const notes = typeof input.notes === "string" ? input.notes.trim() : "";

  if (!petId || !PRICES[service] || !startDate) {
    return { error: "Please complete the service, pet, and date steps.", status: 400 };
  }
  if (input.endDate && !endDate) {
    return { error: "Please select a valid date range.", status: 400 };
  }
  if (endDate && endDate < startDate) {
    return { error: "Please select a valid date range.", status: 400 };
  }

  const [pet, serviceType] = await Promise.all([
    prisma.pet.findFirst({
      where: { pet_id: petId, owner_id: ownerId },
      select: { pet_id: true },
    }),
    prisma.service_type.findFirst({
      where: { name: { equals: service, mode: "insensitive" } },
      select: { service_type_id: true },
    }),
  ]);

  if (!pet) {
    return { error: "The selected pet does not belong to this account.", status: 403 };
  }
  if (!serviceType) {
    return { error: "The selected service is not available.", status: 400 };
  }

  const days = endDate
    ? Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / 86_400_000))
    : 1;

  const existingKey = await prisma.bookingIdempotencyKey.findUnique({
    where: {
      ownerId_scope_key: {
        ownerId,
        scope: "booking.create",
        key: idempotencyKey,
      },
    },
    select: { bookingId: true, expiresAt: true },
  });
  if (existingKey && existingKey.expiresAt > new Date()) {
    return { bookingId: existingKey.bookingId.toString() };
  }

  try {
    const bookingId = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.create({
        data: {
          owner_id: ownerId,
          pet_id: petId,
          service_type_id: serviceType.service_type_id,
          start_date: startDate,
          end_date: endDate,
          notes: notes || null,
          status: "pending",
          total_amount: PRICES[service] * (service === "boarding" ? days : 1),
        },
        select: { booking_id: true },
      });

      await tx.bookingIdempotencyKey.create({
        data: {
          ownerId,
          scope: "booking.create",
          key: idempotencyKey,
          bookingId: booking.booking_id,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
      return booking.booking_id;
    });

    return { bookingId: bookingId.toString() };
  } catch (error) {
    if (error?.code === "P2002") {
      const replay = await prisma.bookingIdempotencyKey.findUnique({
        where: {
          ownerId_scope_key: {
            ownerId,
            scope: "booking.create",
            key: idempotencyKey,
          },
        },
        select: { bookingId: true },
      });
      if (replay) return { bookingId: replay.bookingId.toString() };
    }
    throw error;
  }
}
export async function listSitterBookings(sitterId,where={}) {
  return (await prisma.booking.findMany({where:{...where,sitter_id:sitterId},include:bookingInclude,orderBy:{booking_id:"desc"}})).map(formatBooking);
}
export async function getSitterBooking(sitterId,id) {
  return prisma.booking.findFirst({where:{sitter_id:sitterId,booking_id:identifier(id)},include:bookingInclude});
}
export async function updateSitterBookingStatus(sitterId,id,nextStatus,reason="") {
  if(!isValidBookingStatus(nextStatus)||typeof reason!=="string"||reason.length>1000)throw new BookingError("Invalid booking decision.");
  const bookingId=identifier(id);
  return prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT sitter_id FROM pet_sitter WHERE sitter_id = ${sitterId} FOR UPDATE`;
    const row=await tx.booking.findFirst({where:{booking_id:bookingId,sitter_id:sitterId},include:bookingInclude});
    if(!row)throw new BookingError("Booking not found.",404);
    if(!BOOKING_TRANSITIONS[row.status]?.includes(nextStatus))throw new BookingError("That booking status change is not allowed.",409);
    if(nextStatus==="confirmed") {
      const sitter=await sitterOfferings(String(sitterId),tx);
      if(row.booking_services.some(line=>!sitter.pet_sitter_service.some(offering=>offering.service_type_id===line.service_type_id)))throw new BookingError("A requested service is no longer offered. Resolve the request with the owner before accepting.",409);
      const lines=row.booking_services.map(l=>({startsAt:l.starts_at.toISOString(),endsAt:l.ends_at.toISOString(),overnight:["night","day"].includes(l.pricing_unit)}));
      if(!lines.length&&row.start_date)lines.push({startsAt:instant(row.start_date.toISOString().slice(0,10),row.drop_off??"09:00").toISOString(),endsAt:instant((row.end_date??row.start_date).toISOString().slice(0,10),row.pick_up??"17:00").toISOString(),overnight:row.service_type?.name==="Boarding"});
      if(!lines.length||lines.some(l=>new Date(l.startsAt)<=new Date()))throw new BookingError("This request's start time has passed.",409);
      await validateAvailability(tx,sitter,lines,row.booking_pets.length||1,bookingId);
    }
    const decided=["confirmed","rejected"].includes(nextStatus);
    const updated=await tx.booking.updateMany({where:{booking_id:bookingId,sitter_id:sitterId,status:row.status},data:{status:nextStatus,...(decided?{decided_at:new Date(),rejection_reason:nextStatus==="rejected"?reason.trim()||null:null}:{})}});
    if(!updated.count)throw new BookingError("This booking has already changed.",409);
    await tx.booking_status_history.create({data:{booking_id:bookingId,status:nextStatus,reason:["rejected","cancelled"].includes(nextStatus)?reason.trim()||null:null}});
    await tx.notification.create({data:{user_id:row.pet_owner.users.user_id,type:"booking_status",message:"Your booking #"+bookingId+" was "+nextStatus+".",link:"/owner/bookings/"+bookingId}});
    return {booking:formatBooking(await tx.booking.findUnique({where:{booking_id:bookingId},include:bookingInclude}))};
  },{timeout:20000});
}
