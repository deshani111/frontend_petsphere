import {prisma} from '../../../../lib/prisma';
import {getCurrentSitter} from '../../../../modules/sitter/sitter.service';
import {readPetPolicy} from '../../../../lib/booking-eligibility';
import {endpoint,json,input} from '../../../../modules/bookings/booking-http';
import {BookingError} from '../../../../modules/bookings/booking-rules.mjs';
async function actor(){const sitter=await getCurrentSitter();if(!sitter)throw new BookingError('Sitter access required.',401);return sitter;}
export const GET=endpoint(async()=>{const sitter=await actor();const row=await prisma.pet_sitter.findUnique({where:{sitter_id:sitter.sitter_id},select:{pet_preferences:true}});return json({policy:readPetPolicy(row.pet_preferences)});});
export const PUT=endpoint(async request=>{const sitter=await actor(),policy=readPetPolicy(await input(request));if(!policy)throw new BookingError('Select accepted species and valid optional limits.');await prisma.pet_sitter.update({where:{sitter_id:sitter.sitter_id},data:{pet_preferences:JSON.stringify(policy)}});return json({policy});});
