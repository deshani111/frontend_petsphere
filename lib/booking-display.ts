export const bookingStatusLabel:Record<string,string>={pending:"Awaiting response",confirmed:"Confirmed",in_progress:"Care in progress",completed:"Completed",rejected:"Rejected",cancelled:"Cancelled"};
export function bookingDate(value:string|null|undefined){
 if(!value)return "Not provided";
 const date=new Date(/^\d{4}-\d{2}-\d{2}$/.test(value)?value+"T00:00:00Z":value);
 return Number.isNaN(+date)?"Not provided":date.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Colombo"});
}
export function bookingTime(value:string|null|undefined){
 if(!value)return "Not provided";
 const date=new Date(value);return Number.isNaN(+date)?"Not provided":date.toLocaleString("en-GB",{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"Asia/Colombo"});
}
export const bookingMoney=(value:string)=>"Rs. "+Number(value).toLocaleString("en-LK",{minimumFractionDigits:2,maximumFractionDigits:2});
const noteLabels:Record<string,string>={behaviour:"Behaviour & temperament",behavior:"Behaviour & temperament",health:"Health, allergies & medication",emergency:"Emergency contact",diet:"Special diet",medication:"Medication",allergies:"Allergies",medicalConditions:"Medical conditions",additional:"Additional instructions"};
export function bookingNotes(value:unknown):{label:string;text:string}[]{
 if(typeof value==="string"){
  if(!value.trim())return [];
  try {const parsed:unknown=JSON.parse(value);if(parsed&&typeof parsed==="object"&&!Array.isArray(parsed))return bookingNotes(parsed);}catch{}
  return [{label:"Additional instructions",text:value}];
 }
 if(!value||typeof value!=="object"||Array.isArray(value))return [];
 return Object.entries(value).filter((entry):entry is [string,string]=>typeof entry[1]==="string"&&Boolean(entry[1].trim())).map(([key,text])=>({label:noteLabels[key]??key.replace(/[_-]/g," ").replace(/([a-z])([A-Z])/g,"$1 $2"),text}));
}
