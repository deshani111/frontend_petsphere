import { getCurrentOwnerId } from "../../lib/session";
import { BookingError } from "./booking-rules.mjs";
export const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function owner() {
  const id=await getCurrentOwnerId();
  if(!id)throw new BookingError("Please sign in as a pet owner.",401);
  return id;
}
export async function input(request) {
  const origin=request.headers.get("origin");
  if(origin && new URL(origin).host!==(request.headers.get("host")??new URL(request.url).host))throw new BookingError("Invalid request origin.",403);
  const reader=request.body?.getReader();
  if(!reader)throw new BookingError("Request body required.");
  let size=0;const chunks=[];
  try {
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>100000){await reader.cancel();throw new BookingError("Request too large.",413);}chunks.push(value);}
  }finally{reader.releaseLock();}
  try { const data=JSON.parse(Buffer.concat(chunks).toString());if(!data||typeof data!=="object"||Array.isArray(data))throw Error();return data; }
  catch{throw new BookingError("Invalid request body.");}
}
export function endpoint(handler) {
  return async (...args)=>{try{return await handler(...args);}catch(error){
    if(error instanceof BookingError)return json({message:error.message,fields:error.fields??null},error.status);
    console.error("Booking operation failed",{code:error?.code,name:error?.name,message:error?.message});
    return json({message:"Booking is temporarily unavailable. Please try again."},503);
  }};
}
