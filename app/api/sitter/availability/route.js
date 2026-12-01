import { prisma } from "../../../../lib/prisma";
import { getCurrentSitter,serialize } from "../../../../modules/sitter/sitter.service";
import { BookingError,dateValue } from "../../../../modules/bookings/booking-rules.mjs";
import { endpoint,input,json } from "../../../../modules/bookings/booking-http";
const validTime=value=>typeof value==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
async function actor(){const sitter=await getCurrentSitter();if(!sitter)throw new BookingError("Sitter access is required.",401);return sitter;}
export const GET=endpoint(async()=>{
 const sitter=await actor();
 const [days,blockedDates,capacities]=await Promise.all([
  prisma.sitter_availability.findMany({where:{sitter_id:sitter.sitter_id},orderBy:{weekday:"asc"}}),
  prisma.sitter_unavailable_date.findMany({where:{sitter_id:sitter.sitter_id},orderBy:{unavailable_date:"asc"}}),
  prisma.pet_sitter.findUnique({where:{sitter_id:sitter.sitter_id},select:{boarding_capacity:true,appointment_capacity:true}}),
 ]);
 return json({days:serialize(days),blockedDates:serialize(blockedDates),boardingCapacity:capacities.boarding_capacity,appointmentCapacity:capacities.appointment_capacity});
});
export const PUT=endpoint(async request=>{
 const sitter=await actor(),body=await input(request);
 if(!Array.isArray(body.days)||body.days.length!==7||new Set(body.days.map(d=>d.weekday)).size!==7)throw new BookingError("Availability must include all seven days.");
 for(const day of body.days)if(!Number.isInteger(day.weekday)||day.weekday<0||day.weekday>6||typeof day.isAvailable!=="boolean"||!validTime(day.startTime)||!validTime(day.endTime)||day.startTime>=day.endTime)throw new BookingError("Please provide valid availability times.");
 const capacity={};
 for(const [input,field]of [["boardingCapacity","boarding_capacity"],["appointmentCapacity","appointment_capacity"]]){
  if(body[input]!==undefined){if(!Number.isInteger(body[input])||body[input]<1||body[input]>50)throw new BookingError("Capacity must be between 1 and 50.");capacity[field]=body[input];}
 }
 if(body.blockedDates!==undefined&&(!Array.isArray(body.blockedDates)||body.blockedDates.length>366))throw new BookingError("Too many blocked dates.");
 const blocked=body.blockedDates?.map(item=>{if(typeof item.reason!=="string"||item.reason.length>255)throw new BookingError("Invalid blocked-date reason.");return {sitter_id:sitter.sitter_id,unavailable_date:dateValue(item.date),reason:item.reason};});
 await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT sitter_id FROM pet_sitter WHERE sitter_id = ${sitter.sitter_id} FOR UPDATE`;
  if(Object.keys(capacity).length)await tx.pet_sitter.update({where:{sitter_id:sitter.sitter_id},data:capacity});
  for(const day of body.days)await tx.sitter_availability.upsert({where:{sitter_id_weekday:{sitter_id:sitter.sitter_id,weekday:day.weekday}},update:{is_available:day.isAvailable,start_time:day.startTime,end_time:day.endTime},create:{sitter_id:sitter.sitter_id,weekday:day.weekday,is_available:day.isAvailable,start_time:day.startTime,end_time:day.endTime}});
  if(blocked){await tx.sitter_unavailable_date.deleteMany({where:{sitter_id:sitter.sitter_id}});if(blocked.length)await tx.sitter_unavailable_date.createMany({data:blocked,skipDuplicates:true});}
 });
 return json({message:"Availability saved."});
});
