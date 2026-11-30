"use client";
import { useRef, useState } from "react";
import { ExternalLink, MapPin, Maximize2, X } from "lucide-react";
import styles from "./booking-location.module.css";
export function BookingLocation({address,area,name,demo=false}:{address?:string|null;area?:string|null;name?:string;demo?:boolean}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [opened,setOpened]=useState(false);
 const location=address?.trim()||area?.trim()||"";
 const query=encodeURIComponent(location);
 const mapUrl="https://maps.google.com/maps?q="+query+"&output=embed";
 const externalUrl="https://www.google.com/maps/search/?api=1&query="+query;
 const openMap=()=>{setOpened(true);dialog.current?.showModal();};
 const title=address?(name?name+"’s care location":"Care location"):"Service area";
 return <section className={styles.card}>
  <div className={styles.heading}><span className={styles.icon}><MapPin size={18}/></span><div><h2>Care location</h2><p>A familiar place for their next adventure.</p></div>{demo&&<span className={styles.demo}>Demo location</span>}</div>
  {location?<><button className={styles.preview} onClick={openMap} aria-label="Open care location map and address">
   <svg viewBox="0 0 700 230" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="700" height="230" fill="#f1eee5"/><path d="M0 20H190V95H0ZM265 0H365V76H265ZM500 10H700V86H500ZM25 150H180V230H25ZM260 145H390V230H260ZM485 150H650V230H485Z" fill="#e1e9d7"/><path d="M-10 125L710 108M218-20L225 250M448-20L450 250M-20 25L715 215" stroke="#d9d4c9" strokeWidth="22"/><path d="M-10 125L710 108M218-20L225 250M448-20L450 250M-20 25L715 215" stroke="#fffdf7" strokeWidth="17"/><path d="M610-20Q530 80 590 145T570 260" stroke="#c7dfdf" strokeWidth="35" fill="none"/><circle cx="350" cy="114" r="38" fill="#a13d3f" opacity=".08"/><circle cx="350" cy="114" r="25" fill="#a13d3f" opacity=".1"/></svg>
   <span className={styles.pin}><MapPin size={25} fill="currentColor" stroke="white"/></span><span className={styles.open}><Maximize2 size={14}/> View {address?"map & address":"service area"}</span>
  </button>
  <div className={styles.address}><MapPin size={16}/><div><strong>{title}</strong><p>{location}</p></div><button onClick={openMap}>View map</button></div><p className={styles.locationNote}>{demo?"Sample location for design preview only.":address?"Confirm arrival arrangements with your sitter. Map preview is illustrative; open the map to locate the saved address.":"Only the sitter’s service area is available. Confirm the exact care address with your sitter."}</p></>:<p className={styles.locationNote}>Location not provided. Message your sitter to confirm the care address.</p>}
  <dialog ref={dialog} className={styles.dialog} onClick={event=>{if(event.target===event.currentTarget)dialog.current?.close();}} aria-labelledby="booking-map-title">
   <div className={styles.modalHead}><div><h2 id="booking-map-title">Care location</h2><p>{demo?"Demo location · for design preview only":address?"Saved sitter address":"Sitter’s saved service area"}</p></div><button aria-label="Close map" onClick={()=>dialog.current?.close()}><X size={20}/></button></div>
   {opened&&location&&<iframe title="Care location map" src={mapUrl} loading="lazy" referrerPolicy="no-referrer" className={styles.map}/>}
   <div className={styles.modalAddress}><MapPin size={22}/><div><strong>{title}</strong><p>{location}</p>{demo&&<small>This is sample preview data, not a booked sitter’s address.</small>}</div></div>
   <a href={externalUrl} target="_blank" rel="noopener noreferrer" className={styles.external}>Open in Google Maps <ExternalLink size={14}/></a>
  </dialog>
 </section>;
}
