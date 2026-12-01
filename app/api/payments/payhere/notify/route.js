import {endpoint,json} from '../../../../../modules/bookings/booking-http';
import {BookingError} from '../../../../../modules/bookings/booking-rules.mjs';
import {notify} from '../../../../../modules/payments/payhere.service';
export const POST=endpoint(async request=>{if(!request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))throw new BookingError('Form-encoded notification required.');const text=await request.text();if(text.length>16000)throw new BookingError('Notification too large.',413);const params=new URLSearchParams(text);for(const key of params.keys())if(params.getAll(key).length!==1)throw new BookingError('Duplicate notification fields.');await notify(Object.fromEntries(params));return json({ok:true});});
