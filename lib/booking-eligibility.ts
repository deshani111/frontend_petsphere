export type Eligibility={eligible:boolean;reasonCode:string;reasonMessage:string};
export type PetPolicy={species:string[];maxWeight?:number;minAge?:number;maxAge?:number;excludedBreeds?:string[]};
export const speciesKey=(value:unknown)=>(({dogs:'dog',cats:'cat',birds:'bird'} as Record<string,string>)[String(value??'').trim().toLowerCase()]??String(value??'').trim().toLowerCase());
export function readPetPolicy(value:unknown):PetPolicy|null{
 if(typeof value==='string'){try{return readPetPolicy(JSON.parse(value));}catch{const values=value.split(/[,;]/).map(speciesKey);return values.length&&values.every(s=>['dog','cat','bird','other'].includes(s))?{species:values}:null;}}
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const p=value as Partial<PetPolicy>;
 if(!Array.isArray(p.species)||!p.species.length||p.species.some(s=>!['dog','cat','bird','other'].includes(s)))return null;
 for(const key of ['maxWeight','minAge','maxAge'] as const)if(p[key]!=null&&(typeof p[key]!=='number'||!Number.isFinite(p[key])||p[key]!<0))return null;
 if(p.minAge!=null&&p.maxAge!=null&&p.minAge>p.maxAge)return null;
 if(p.excludedBreeds!=null&&(!Array.isArray(p.excludedBreeds)||p.excludedBreeds.some(s=>typeof s!=='string')))return null;
 return p as PetPolicy;
}
export function evaluatePet(pet:{species:unknown;breed?:unknown;age?:unknown;weight_kg?:unknown},policy:PetPolicy|null):Eligibility{
 const no=(reasonCode:string,reasonMessage:string)=>({eligible:false,reasonCode,reasonMessage});
 if(!policy)return {eligible:true,reasonCode:'PREFERENCES_UNCONFIGURED',reasonMessage:'This sitter has not configured accepted pets yet. Your booking request will need the sitter to confirm.'};
 const species=speciesKey(pet.species);
 if(!species)return no('SPECIES_MISSING','Add this pet’s species to check eligibility.');
 if(!policy.species.includes(species))return no('SPECIES_UNSUPPORTED',`This sitter doesn't accept ${species==='other'?'this pet type':species+'s'}.`);
 if(policy.maxWeight!=null){if(pet.weight_kg==null||pet.weight_kg==='')return no('WEIGHT_MISSING','Add this pet’s weight to check the sitter’s limit.');if(Number(pet.weight_kg)>policy.maxWeight)return no('WEIGHT_LIMIT',`This sitter accepts pets weighing up to ${policy.maxWeight} kg.`);}
 if(policy.minAge!=null||policy.maxAge!=null){if(pet.age==null)return no('AGE_MISSING','Add this pet’s age to check eligibility.');if((policy.minAge!=null&&Number(pet.age)<policy.minAge)||(policy.maxAge!=null&&Number(pet.age)>policy.maxAge))return no('AGE_LIMIT',"This sitter doesn't accept pets of this age.");}
 if(policy.excludedBreeds?.length){if(!pet.breed)return no('BREED_MISSING','Add this pet’s breed to check eligibility.');if(policy.excludedBreeds.some(b=>b.trim().toLowerCase()===String(pet.breed).trim().toLowerCase()))return no('BREED_EXCLUDED','This sitter has explicitly excluded this breed.');}
 return {eligible:true,reasonCode:'ELIGIBLE',reasonMessage:''};
}
