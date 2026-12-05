"use client";
import { createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode } from "react";
import { usePathname,useRouter,useSearchParams } from "next/navigation";
import {evaluatePet,type PetPolicy,type Eligibility} from "../../../../../../lib/booking-eligibility";
import SitterDiscovery from "../../../sitters/sitter-discovery";
import type { ApiPet } from "../../../../../../lib/pet-api";
import { serviceDateMode } from "../../../../../../modules/bookings/booking-rules.mjs";

export type ServiceId=string;
export type Draft={
 serviceIds:string[];petIds:string[];startDate:string|null;endDate:string|null;dropOff:string;pickUp:string;
 notes:Record<string,string>;petNotes:Record<string,Record<string,string>>;
 schedules:Record<string,{date:string;time:string;duration:number}>;
};
export type Offering={id:string;name:string;description:string;price:string|null;unit:string|null;basis:string;duration:number;bookable:boolean;reason:string};
type PriceLine={serviceId:string;name:string;price:string;unit:string;basis:string;quantity:number;petMultiplier:number;total:string;startsAt:string;endsAt:string};
type Quote={lines:PriceLine[];total:string;fee:string;currency:string};
const empty:Draft={serviceIds:[],petIds:[],startDate:null,endDate:null,dropOff:"09:00",pickUp:"17:00",notes:{},petNotes:{},schedules:{}};
const BookingContext=createContext<{
 draft:Draft;setDraft:(value:Partial<Draft>)=>void;pets:(ApiPet & {eligibility:Eligibility})[];services:Offering[];sitter:{id:string;name:string};
 availability:{weekly:{weekday:number;is_available:boolean}[];blocked:string[]};draftId:string;href:(step?:string)=>string;flush:()=>Promise<void>;addPet:()=>Promise<void>;submit:()=>Promise<void>;
 price:Quote|null;quoteError:string;quoting:boolean;submitting:boolean;error:string;dirty:boolean;
} | null>(null);
async function request(path:string,options?:RequestInit){
 const response=await fetch(path,{cache:"no-store",...options}),data=await response.json().catch(()=>null);
 if(!response.ok||!data)throw new Error(data?.message??"Booking is temporarily unavailable.");
 return data;
}
const body=(data:unknown,method="POST")=>({method,headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});

export function BookingProvider({children}:{children:ReactNode}){
 const query=useSearchParams(),path=usePathname(),router=useRouter();
 const requestedDraft=query.get("draftId"),requestedSitter=query.get("sitterId"),newPet=query.get("addedPet");
 const [state,setState]=useState<{id:string;data:Draft;sitterId:string;version:number;bookingId?:string}|null>(null);
 const [draft,updateDraft]=useState<Draft>(empty);
 const [pets,setPets]=useState<ApiPet[]>([]),[services,setServices]=useState<Offering[]>([]),[sitter,setSitter]=useState({id:"",name:""});
 const [policy,setPolicy]=useState<PetPolicy|null>(null),[availability,setAvailability]=useState<{weekly:{weekday:number;is_available:boolean}[];blocked:string[]}>({weekly:[],blocked:[]});
 const [error,setError]=useState(""),[price,setPrice]=useState<Quote|null>(null),[quoteError,setQuoteError]=useState(""),[quoting,setQuoting]=useState(false),[submitting,setSubmitting]=useState(false),[dirty,setDirty]=useState(false);
 const current=useRef(empty),version=useRef(0),saved=useRef(""),chain=useRef<Promise<void>>(Promise.resolve()),boot=useRef<Promise<unknown>|null>(null);
 const bootSitter=useRef<string|null>(null),optionsSignature=useRef("");
 const activeId=state?.id;
 const sitterId=state?.sitterId;
 const [notice,setNotice]=useState("");
 useEffect(()=>{
  let gone=false;
  async function load(){
   if(!requestedDraft&&!requestedSitter)return;
   if(!requestedDraft&&bootSitter.current!==requestedSitter){boot.current=null;bootSitter.current=requestedSitter;}
   const row=requestedDraft?await request("/api/bookings/drafts/"+encodeURIComponent(requestedDraft)):
    await (boot.current??=request("/api/bookings/drafts",body({sitterId:requestedSitter})));
   if(gone)return;
   if(row.bookingId){router.replace("/owner/bookings/requested?bookingId="+row.bookingId);return;}
   const [options,animals]=await Promise.all([request("/api/bookings/options?sitterId="+row.sitterId),request("/api/pets")]);
   if(gone)return;
   const original=JSON.stringify(row.data);
   const restored=structuredClone(row.data) as Draft;
   if(newPet&&animals.some((pet:ApiPet)=>String(pet.pet_id)===newPet&&evaluatePet(pet,options.petPolicy).eligible)&&!restored.petIds.includes(newPet))restored.petIds=[...restored.petIds,newPet];
   const previous=restored.serviceIds.length+restored.petIds.length;
   restored.serviceIds=restored.serviceIds.filter(id=>options.services.some((s:Offering)=>s.id===id&&s.bookable));
   restored.petIds=restored.petIds.filter(id=>animals.some((p:ApiPet)=>String(p.pet_id)===id&&evaluatePet(p,options.petPolicy).eligible));
   const rangeIds=restored.serviceIds.filter(id=>{
    const service=options.services.find((item:Offering)=>item.id===id);
    return service&&serviceDateMode(service.name,service.unit)==="range";
   });
   if(!rangeIds.length){restored.startDate=null;restored.endDate=null;}
   restored.schedules=Object.fromEntries(Object.entries(restored.schedules??{}).filter(([id])=>{
    const service=options.services.find((item:Offering)=>item.id===id);
    return restored.serviceIds.includes(id)&&service&&serviceDateMode(service.name,service.unit)==="session";
   }));
   for(const id of restored.serviceIds){
    const service=options.services.find((item:Offering)=>item.id===id);
    if(service&&serviceDateMode(service.name,service.unit)==="session"&&!restored.schedules[id])restored.schedules[id]={date:"",time:"09:00",duration:service.duration};
   }
   if(previous!==restored.serviceIds.length+restored.petIds.length)setNotice("Ineligible previous selections were removed. Review services and pets.");
   const added=animals.find((p:ApiPet)=>String(p.pet_id)===newPet);
   if(added&&!evaluatePet(added,options.petPolicy).eligible)setNotice("Your pet was saved but cannot be selected: "+evaluatePet(added,options.petPolicy).reasonMessage);
   optionsSignature.current=JSON.stringify(options);setPrice(null);
   setPolicy(options.petPolicy);setAvailability(options.availability);
   current.current=restored;version.current=row.version;saved.current=original;
   setServices(options.services);setPets(animals);setSitter(options.sitter);updateDraft(restored);setState(row);
   if(!requestedDraft)router.replace(path+"?draftId="+row.id);
  }
  void load().catch(failure=>{if(!gone)setError(failure.message);});
  return()=>{gone=true;};
 },[requestedDraft,requestedSitter,newPet,path,router]);
 const setDraft=useCallback((patch:Partial<Draft>)=>{
  const previous=current.current,next={...previous,...patch};
  if(patch.serviceIds){
   next.serviceIds=patch.serviceIds.filter(id=>services.some(s=>s.id===id&&s.bookable));
   const previousRange=previous.serviceIds.some(id=>{const service=services.find(item=>item.id===id);return service&&serviceDateMode(service.name,service.unit)==="range";});
   const nextRange=next.serviceIds.some(id=>{const service=services.find(item=>item.id===id);return service&&serviceDateMode(service.name,service.unit)==="range";});
   if(previousRange!==nextRange){next.startDate=null;next.endDate=null;}
   next.schedules=Object.fromEntries(Object.entries(next.schedules??{}).filter(([id])=>{
    const service=services.find(item=>item.id===id);
    return next.serviceIds.includes(id)&&service&&serviceDateMode(service.name,service.unit)==="session";
   }));
   for(const id of next.serviceIds){
    const service=services.find(item=>item.id===id);
    if(service&&serviceDateMode(service.name,service.unit)==="session"&&!next.schedules[id])next.schedules[id]={date:"",time:"09:00",duration:service.duration};
   }
  }
  next.petIds=next.petIds.filter(id=>pets.some(p=>String(p.pet_id)===id&&evaluatePet(p,policy).eligible));current.current=next;updateDraft(next);setPrice(null);setDirty(true);
 },[services,pets,policy]);
 const flush=useCallback(()=>{
  const run=async()=>{
   if(!activeId)return;
   const snapshot=current.current,key=JSON.stringify(snapshot);
   if(key===saved.current)return;
   const result=await request("/api/bookings/drafts/"+activeId,body({data:snapshot,version:version.current},"PATCH"));
   version.current=result.version;saved.current=key;setError("");
   if(JSON.stringify(current.current)===key)setDirty(false);
  };
  const task=chain.current.catch(()=>{}).then(run);chain.current=task;return task;
 },[activeId]);
 useEffect(()=>{
  if(!activeId)return;
  const timer=window.setTimeout(()=>{void flush().catch(failure=>setError(failure.message));},500);
  return()=>window.clearTimeout(timer);
 },[draft,activeId,flush]);
 useEffect(()=>{
  if(!activeId)return;
  const abort=new AbortController(),timer=window.setTimeout(()=>{
   setQuoting(true);setPrice(null);
   void request("/api/bookings/quote",{...body({draftId:activeId,data:draft}),signal:abort.signal}).then(result=>{
    if(!abort.signal.aborted){setPrice(result);setQuoteError("");}
   }).catch(failure=>{if(!abort.signal.aborted)setQuoteError(failure.message);}).finally(()=>{if(!abort.signal.aborted)setQuoting(false);});
  },250);
  return()=>{window.clearTimeout(timer);abort.abort();};
 },[draft,activeId]);
 useEffect(()=>{
  if(!activeId||!sitterId)return;let gone=false,busy=false;
  async function refresh(){if(busy)return;busy=true;try{const [options,animals]=await Promise.all([request("/api/bookings/options?sitterId="+sitterId),request("/api/pets")]);if(gone)return;
   const before=current.current,next={...before,serviceIds:before.serviceIds.filter(id=>options.services.some((s:Offering)=>s.id===id&&s.bookable)),petIds:before.petIds.filter(id=>animals.some((p:ApiPet)=>String(p.pet_id)===id&&evaluatePet(p,options.petPolicy).eligible))};
   setServices(options.services);setPets(animals);setPolicy(options.petPolicy);setAvailability(options.availability);
   const invalidated=JSON.stringify(before)!==JSON.stringify(next),settingsChanged=optionsSignature.current!==JSON.stringify(options);optionsSignature.current=JSON.stringify(options);
   if(invalidated||settingsChanged){current.current=next;updateDraft(next);setPrice(null);setDirty(true);setNotice(invalidated?"The sitter’s settings changed. Ineligible selections were removed; review your booking.":"Sitter settings updated. Prices and availability are being rechecked.");}
  }catch(e){if(!gone){setPrice(null);setError((e as Error).message);}}finally{busy=false;}}
  const focus=()=>{if(document.visibilityState==="visible")void refresh();};const timer=setInterval(focus,30000);window.addEventListener("focus",focus);return()=>{gone=true;clearInterval(timer);window.removeEventListener("focus",focus);};
 },[activeId,sitterId]);
 const href=(step="")=>"/owner/bookings/new"+(step?"/"+step:"")+"?draftId="+activeId;
 async function addPet(){try{await flush();router.push("/owner/pets/add?bookingDraft="+activeId);}catch(failure){setError((failure as Error).message);}}
 async function submit(){
  if(submitting||!activeId)return;
  setSubmitting(true);setError("");
  try{await flush();const result=await request("/api/bookings",body({draftId:activeId}));router.push("/owner/bookings/requested?bookingId="+result.bookingId);}
  catch(failure){setError((failure as Error).message);setSubmitting(false);}
 }
 if(!requestedDraft&&!requestedSitter)return <main className="mx-auto w-full min-w-0 max-w-[1200px] px-5 py-5 lg:px-8"><p className="mb-4 rounded-xl border border-[#efdcda] bg-white px-4 py-3 text-sm leading-relaxed text-[#74696a]">Choose a sitter and select <strong className="font-semibold text-[#a13d3f]">Book now</strong> to start your booking. The form will show their services and prices.</p><SitterDiscovery/></main>;
 if(!state||(requestedDraft&&state.id!==requestedDraft)||(requestedSitter&&state.sitterId!==requestedSitter))return <div className="p-6" role="status">{error||"Loading booking…"}</div>;
 return <BookingContext.Provider value={{draft,setDraft,pets:pets.map(p=>({...p,eligibility:evaluatePet(p,policy)})),services,availability,sitter,draftId:state.id,href,flush,addPet,submit,price,quoteError,quoting,submitting,error,dirty}}>
 {notice&&<p role="status" className="mx-5 mt-3 text-sm text-[#a13d3f]">{notice}</p>}{error&&<p role="alert" className="mx-5 mt-3 text-sm text-[#a13d3f]">{error}</p>}{children}
 </BookingContext.Provider>;
}
export function useBooking(){const value=useContext(BookingContext);if(!value)throw Error("Booking provider is required.");return value;}
export function BookingStepLink({step,children,className,disabled=false}:{step?:string;children:ReactNode;className?:string;disabled?:boolean}){
 const {href,flush}=useBooking(),router=useRouter();const [error,setError]=useState("");
 return <span><button type="button" className={className} disabled={disabled} onClick={()=>{void flush().then(()=>router.push(href(step))).catch(failure=>setError(failure.message));}}>{children}</button>
 {error&&<span role="alert" className="block text-xs text-[#a13d3f]">{error}</span>}</span>;
}
