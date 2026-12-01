"use client";
import { useState } from "react";
export function BookingDecision({id,status,onChanged}:{id:string;status:string;onChanged?:()=>void}){
 const [reason,setReason]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[rejecting,setRejecting]=useState(false);
 async function decide(value:string){
  setBusy(true);setError("");
  try{
   const r=await fetch("/api/sitter/bookings/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({status:value,reason})}),data=await r.json();
   if(!r.ok)throw Error(data.message);
   onChanged?.();setRejecting(false);
  }catch(failure){setError((failure as Error).message);}finally{setBusy(false);}
 }
 return <div className="mt-3 text-sm">
 {status==="pending"&&<div className="flex gap-2"><button type="button" disabled={busy} className="rounded-lg bg-[#a13d3f] px-3 py-2 text-white" onClick={()=>void decide("confirmed")}>Accept</button>
 <button type="button" disabled={busy} className="rounded-lg border border-[#d9b4b4] px-3 py-2 text-[#a13d3f]" onClick={()=>setRejecting(!rejecting)}>Reject</button></div>}
 {rejecting&&<div className="mt-2"><label className="block">Reason (optional)<textarea className="mt-1 w-full rounded border p-2" value={reason} maxLength={1000} onChange={e=>setReason(e.target.value)}/></label><button type="button" disabled={busy} className="text-[#a13d3f] underline" onClick={()=>void decide("rejected")}>Confirm rejection</button></div>}
 {status==="confirmed"&&<button type="button" disabled={busy} onClick={()=>void decide("in_progress")}>Start care</button>}
 {status==="in_progress"&&<button type="button" disabled={busy} onClick={()=>void decide("completed")}>Complete care</button>}
 {error&&<p role="alert" className="mt-2 text-[#a13d3f]">{error}</p>}
 </div>;
}
