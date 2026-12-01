"use client";
import { Suspense,useCallback,useEffect,useLayoutEffect,useRef,useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter,useSearchParams } from "next/navigation";
import { ArrowLeft,ArrowUpRight,LoaderCircle,MessageCircle,Search,Send } from "lucide-react";
import styles from "./messages-screen.module.css";

type Thread={id:string;bookingId:string|null;userId:string;name:string;role:string;photo:string|null;bookingStatus:string|null;preview:string;sentAt:string;unread:number};
type Message={id:string;text:string;mine:boolean;seen:boolean;sentAt:string};
async function request(path:string,options?:RequestInit){const response=await fetch(path,{cache:"no-store",...options});const data=await response.json();if(!response.ok)throw Object.assign(Error(data.message||"Messages are temporarily unavailable."),{status:response.status});return data;}
const payload=(data:unknown,method="POST")=>({method,headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});
const initials=(name:string)=>name.split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join("");
const date=(value:string)=>new Date(value).toLocaleDateString("en-GB",{day:"numeric",month:"short",timeZone:"Asia/Colombo"});
const time=(value:string)=>new Date(value).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Colombo"});
function Avatar({thread}:{thread:Thread}){const [failed,setFailed]=useState(false);return <span className={styles.avatar}>{thread.photo&&!failed?<Image src={thread.photo} alt="" width={40} height={40} unoptimized onError={()=>setFailed(true)}/>:initials(thread.name)}</span>;}
export function MessagesScreen({role}:{role:"owner"|"sitter"}){return <Suspense fallback={<p className="p-5 text-sm">Loading messages…</p>}><Inbox role={role}/></Suspense>;}
function Inbox({role}:{role:"owner"|"sitter"}){
 const params=useSearchParams(),router=useRouter(),bookingId=params.get("bookingId"),userId=params.get("userId");
 const selectedId=bookingId?"booking:"+bookingId:userId?"user:"+userId:null;
 const [threads,setThreads]=useState<Thread[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(""),[search,setSearch]=useState("");
 const refresh=useCallback(async()=>{try{const data=await request("/api/messages");setThreads(data.conversations);setError("");}catch(failure){const e=failure as Error & {status?:number};if([401,403].includes(e.status??0))setThreads([]);setError(e.message);}finally{setLoading(false);}},[]);
 useEffect(()=>{let gone=false;const load=async()=>{if(!gone)await refresh();};void load();const focus=()=>{if(document.visibilityState==="visible")void load();};const timer=window.setInterval(focus,5000);window.addEventListener("focus",focus);return()=>{gone=true;window.clearInterval(timer);window.removeEventListener("focus",focus);};},[refresh]);
 const selected=threads.find(thread=>thread.id===selectedId);
 const visible=threads.filter(thread=>(thread.name+" "+(thread.bookingId??"")+" "+thread.preview).toLowerCase().includes(search.trim().toLowerCase()));
 return <main className={styles.page}>
  <aside className={`${styles.inbox} ${selectedId?styles.mobileHidden:""}`}>
   <header className={styles.inboxHeader}><div><h1>Messages</h1><p>Your pet care conversations.</p></div><span className={styles.count}>{threads.length}</span></header>
   <label className={styles.search}><Search size={16}/><input aria-label="Search conversations" placeholder="Search names or bookings" value={search} onChange={e=>setSearch(e.target.value)}/></label>
   <div className={styles.list}>{loading?<p className={styles.notice} role="status">Loading conversations…</p>:visible.map(thread=><button key={thread.id} onClick={()=>router.replace("/"+role+"/messages?"+(thread.bookingId?"bookingId="+thread.bookingId:"userId="+thread.userId),{scroll:false})} className={`${styles.thread} ${thread.id===selectedId?styles.selected:""}`} aria-pressed={thread.id===selectedId}><Avatar thread={thread}/><span className={styles.threadCopy}><span className={styles.threadTop}><strong>{thread.name}</strong><time>{date(thread.sentAt)}</time></span><span className={styles.role}>{thread.role}{thread.bookingId?" · Booking #"+thread.bookingId:" · Direct message"}</span><span className={styles.preview}>{thread.preview}</span></span>{thread.unread>0&&<span className={styles.unread}>{thread.unread}</span>}</button>)}
   {!loading&&!visible.length&&<div className={styles.notice}>{search?"No conversations match your search.":"No conversations yet. Open a booking to message the other participant."}<Link href={"/"+role+"/bookings"}>View bookings <ArrowUpRight size={13}/></Link></div>}</div>
   {error&&<div className={styles.inboxError} role="alert">{error}<button onClick={()=>void refresh()}>Try again</button></div>}
  </aside>
  <section className={`${styles.chat} ${!selectedId?styles.mobileHidden:""}`}>
   {selected?<Chat key={selected.id} thread={selected} role={role} onRead={refresh}/>:<div className={styles.empty}><span><MessageCircle size={28}/></span><h2>{selectedId?loading?"Loading conversation…":"Conversation unavailable":"A little closer to their care"}</h2><p>{selectedId?"Choose an available conversation from your inbox.":"Select a conversation to plan a stay, share care instructions, or ask for an update."}</p>{selectedId&&<Link href={"/"+role+"/messages"}>Back to messages</Link>}</div>}
  </section>
 </main>;
}
function Chat({thread,role,onRead}:{thread:Thread;role:"owner"|"sitter";onRead:()=>Promise<void>}){
 const path=thread.bookingId?"/api/bookings/"+thread.bookingId+"/messages":"/api/messages/"+thread.userId;
 const [messages,setMessages]=useState<Message[]>([]),[draft,setDraft]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(true),[sending,setSending]=useState(false),[before,setBefore]=useState<string|null>(null),[paging,setPaging]=useState(false),[attempt,setAttempt]=useState(0);
 const panel=useRef<HTMLDivElement>(null),bottom=useRef(true),initialized=useRef(false),marked=useRef(""),anchor=useRef<number|null>(null),sendBusy=useRef(false);
 const merge=(old:Message[],incoming:Message[])=>[...new Map([...old,...incoming].map(item=>[item.id,item])).values()].sort((a,b)=>BigInt(a.id)<BigInt(b.id)?-1:1);
 useEffect(()=>{let gone=false,busy=false;const abort=new AbortController();async function load(){if(busy)return;busy=true;try{const data=await request(path,{signal:abort.signal});if(!gone){setMessages(old=>merge(old,data.messages));if(!initialized.current){setBefore(data.before);initialized.current=true;}setError("");}}catch(failure){if(!gone){const e=failure as Error & {status?:number};if([401,403,404].includes(e.status??0))setMessages([]);setError(e.message);}}finally{busy=false;if(!gone)setLoading(false);}}void load();const focus=()=>{if(document.visibilityState==="visible")void load();};const timer=window.setInterval(focus,4000);window.addEventListener("focus",focus);document.addEventListener("visibilitychange",focus);return()=>{gone=true;abort.abort();window.clearInterval(timer);window.removeEventListener("focus",focus);document.removeEventListener("visibilitychange",focus);};},[path,attempt]);
 useLayoutEffect(()=>{const box=panel.current;if(!box)return;if(anchor.current!==null){box.scrollTop+=box.scrollHeight-anchor.current;anchor.current=null;}else if(bottom.current)box.scrollTop=box.scrollHeight;},[messages]);
 useEffect(()=>{const box=panel.current,last=[...messages].reverse().find(message=>!message.mine&&!message.seen);if(!last||marked.current===last.id||document.visibilityState!=="visible"||!box||!bottom.current)return;marked.current=last.id;void request(path,{...payload({through:last.id},"PATCH")}).then(()=>onRead()).catch(()=>{marked.current="";});},[messages,path,onRead]);
 async function send(){const text=draft.trim();if(!text||sendBusy.current)return;sendBusy.current=true;setSending(true);setError("");try{const message=await request(path,payload({text}));bottom.current=true;setMessages(old=>merge(old,[message]));setDraft("");void onRead();}catch(failure){setError((failure as Error).message);}finally{sendBusy.current=false;setSending(false);}}
 async function older(){if(!before||paging)return;setPaging(true);try{const data=await request(path+"?before="+before);anchor.current=panel.current?.scrollHeight??null;bottom.current=false;setMessages(old=>merge(old,data.messages));setBefore(data.before);}catch(failure){setError((failure as Error).message);}finally{setPaging(false);}}
 return <><header className={styles.chatHeader}><Link className={styles.back} href={"/"+role+"/messages"} aria-label="Back to messages"><ArrowLeft size={19}/></Link><Avatar thread={thread}/><div className={styles.person}><h2>{thread.name}</h2><p>{thread.role}{thread.bookingId?" · Booking #"+thread.bookingId:" · Direct conversation"}</p></div>{thread.bookingId&&<Link className={styles.booking} href={"/"+role+"/bookings/"+thread.bookingId}>View booking <ArrowUpRight size={14}/></Link>}</header>
 <div className={styles.messageArea} ref={panel} onScroll={e=>{const box=e.currentTarget;bottom.current=box.scrollHeight-box.scrollTop-box.clientHeight<32;}}>
 {before&&<button className={styles.earlier} disabled={paging} onClick={()=>void older()}>{paging?"Loading…":"Load earlier messages"}</button>}
 {loading?<p className={styles.notice} role="status">Loading messages…</p>:!messages.length&&!error?<div className={styles.start}><MessageCircle size={23}/><h3>Start the conversation</h3><p>Say hello and discuss the care details here.</p></div>:messages.map((message,index)=><div key={message.id}>{(index===0||date(messages[index-1].sentAt)!==date(message.sentAt))&&<p className={styles.day}>{date(message.sentAt)}</p>}<article className={`${styles.bubble} ${message.mine?styles.sent:styles.received}`}><p>{message.text}</p><footer>{time(message.sentAt)}{message.mine?" · "+(message.seen?"Seen":"Sent"):""}</footer></article></div>)}
 </div>
 {error&&<div className={styles.error} role="alert">{error}<button onClick={()=>setAttempt(value=>value+1)}>Retry</button></div>}
 <form className={styles.composer} onSubmit={e=>{e.preventDefault();void send();}}><label className="sr-only" htmlFor="message-text">Message</label><textarea id="message-text" rows={1} maxLength={2000} value={draft} placeholder="Write a message…" onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send();}}}/><button type="submit" disabled={sending||!draft.trim()||loading} aria-label="Send message">{sending?<LoaderCircle size={17} className="animate-spin"/>:<Send size={17}/>}</button></form>
 </>;
}
