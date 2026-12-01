"use client";
import { useState } from "react";
export function ServicePricing({id,price,unit,basis,duration,onSaved}:{id:string;price:number;unit:string;basis:string;duration:number;onSaved:()=>void}){
 const [open,setOpen]=useState(false),[rate,setRate]=useState(String(price)),[pricingUnit,setUnit]=useState(unit),[pricingBasis,setBasis]=useState(basis),[minutes,setMinutes]=useState(duration),[error,setError]=useState(""),[saving,setSaving]=useState(false);
 async function save(){
  setSaving(true);setError("");
  try{const r=await fetch("/api/sitter/services/"+id,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({price:rate,unit:pricingUnit,basis:pricingBasis,duration:minutes})}),data=await r.json();if(!r.ok)throw Error(data.message);setOpen(false);onSaved();}
  catch(failure){setError((failure as Error).message);}finally{setSaving(false);}
 }
 return <div className="text-xs"><button type="button" onClick={()=>setOpen(!open)} className="text-[#a13d3f] underline">Edit pricing</button>{open&&<div className="mt-3 grid gap-2">
 <label>Rate (LKR)<input type="number" min="0" step="0.01" className="ml-2 w-24 rounded border p-1" value={rate} onChange={e=>setRate(e.target.value)}/></label>
 <label>Unit<select value={pricingUnit} onChange={e=>setUnit(e.target.value)} className="ml-2 rounded border p-1">{["night","day","session","hour"].map(item=><option key={item}>{item}</option>)}</select></label>
 <label>Charge<select value={pricingBasis} onChange={e=>setBasis(e.target.value)} className="ml-2 rounded border p-1"><option value="booking">Per booking</option><option value="pet">Per pet</option></select></label>
 <label>Appointment minutes<input type="number" min="15" max="720" className="ml-2 w-20 rounded border p-1" value={minutes} onChange={e=>setMinutes(Number(e.target.value))}/></label>
 <button type="button" disabled={saving} onClick={()=>void save()} className="rounded bg-[#a13d3f] p-2 text-white">Save</button>
 {error&&<p role="alert">{error}</p>}</div>}</div>;
}
