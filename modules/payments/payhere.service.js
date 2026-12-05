import {randomUUID} from 'node:crypto';
import {prisma} from '../../lib/prisma';
import {BookingError,identifier,cents,money} from '../bookings/booking-rules.mjs';
import {bookingInclude,formatBooking} from '../bookings/booking.service';
import {checkoutHash,verifySignature,nextPaymentStatus,sandboxEndpoint} from './payhere-rules.mjs';
import {recordEarning} from '../finance/finance.service';
export function config(){
 const {PAYHERE_MERCHANT_ID:merchant,PAYHERE_MERCHANT_SECRET:secret,APP_BASE_URL:base,PAYHERE_NOTIFY_BASE_URL:notify}=process.env;
 if(process.env.PAYHERE_SANDBOX!=='true')throw new BookingError('PayHere Sandbox must be enabled: set PAYHERE_SANDBOX=true.',503);
 const missing=Object.entries({PAYHERE_MERCHANT_ID:merchant,PAYHERE_MERCHANT_SECRET:secret,APP_BASE_URL:base,PAYHERE_NOTIFY_BASE_URL:notify}).filter(([,value])=>!value?.trim()).map(([key])=>key);
 if(missing.length)throw new BookingError('PayHere sandbox setup is incomplete. Set these in your local .env: '+missing.join(', ')+'.',503);
 for(const value of [base,notify]){const url=new URL(value);if(url.username||url.password||url.search||url.hash||!['http:','https:'].includes(url.protocol))throw new BookingError('Invalid payment URL configuration.',503);}
 const url=new URL(notify);if(url.protocol!=='https:'||['localhost','127.0.0.1','::1','[::1]'].includes(url.hostname))throw new BookingError('PayHere requires a public HTTPS notification URL.',503);
 return {merchant,secret,base:base.replace(/\/$/,''),notify:notify.replace(/\/$/,'')};
}
export async function initiate(ownerId,input){
 const cfg=config(),id=identifier(input.bookingId);
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${id} FOR UPDATE`;
  const row=await tx.booking.findFirst({where:{booking_id:id,owner_id:ownerId},include:{...bookingInclude,pet_owner:{select:{address:true,city:true,users:{select:{first_name:true,last_name:true,email:true,phone_number:true}}}}}});
  if(!row)throw new BookingError('Booking not found.',404);
  const view=formatBooking(row),paid=cents(view.paymentSummary.paid);
  if(!['confirmed','in_progress'].includes(row.status)||!view.pricing.totalKnown||cents(row.total_amount)<=paid||row.payment.some(p=>['refunded','chargeback'].includes(p.status)))throw new BookingError('This booking is not eligible for payment.',409);
  const user=row.pet_owner.users,customer={first_name:input.first_name??user.first_name,last_name:input.last_name??user.last_name,email:user.email,phone:input.phone??user.phone_number,address:input.address??row.pet_owner.address,city:input.city??row.pet_owner.city,country:input.country};
  for(const [key,value] of Object.entries(customer))if(typeof value!=='string'||!value.trim()||value.length>255)throw new BookingError('Please provide valid billing '+key.replace('_',' ')+'.');
  if(!/^\+?[\d ()-]{7,25}$/.test(customer.phone)||!/^\S+@\S+\.\S+$/.test(customer.email))throw new BookingError('Provide valid billing contact details.');
  for(const key of Object.keys(customer))customer[key]=customer[key].trim();
  const amount=money(cents(row.total_amount)-paid);
  let payment=await tx.payment.findFirst({where:{booking_id:id,status:'pending'}});
  if(payment&&!payment.gateway_order_id)throw new BookingError('An existing payment is awaiting resolution.',409);
  if(payment&&money(cents(payment.amount))!==amount)throw new BookingError('An existing payment has a different amount. Resolve it before retrying.',409);
  if(!payment)payment=await tx.payment.create({data:{booking_id:id,amount,status:'pending',gateway_order_id:'PS-'+randomUUID(),currency:'LKR',customer}});
  await tx.payment.update({where:{payment_id:payment.payment_id},data:{customer}});
  const order=payment.gateway_order_id;
  return {action:sandboxEndpoint,fields:{merchant_id:cfg.merchant,order_id:order,items:'PetSphere booking #'+id,amount,currency:'LKR',hash:checkoutHash(cfg.merchant,order,amount,cfg.secret),return_url:cfg.base+'/owner/payments/result?order='+order,cancel_url:cfg.base+'/owner/payments/result?cancelled=1&order='+order,notify_url:cfg.notify+'/api/payments/payhere/notify',...customer}};
 },{timeout:20000});
}
export async function notify(fields){
 const cfg=config();
 if(!['2','0','-1','-2','-3'].includes(fields.status_code)||!verifySignature(fields,cfg.merchant,cfg.secret))throw new BookingError('Invalid payment signature.',400);
 if(!fields.payment_id||fields.payment_id.length>100||!/^\d+\.\d{2}$/.test(fields.payhere_amount))throw new BookingError('Invalid payment notification.');
 const found=await prisma.payment.findUnique({where:{gateway_order_id:fields.order_id}});if(!found?.booking_id)throw new BookingError('Payment not found.',404);
 await prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT booking_id FROM booking WHERE booking_id=${found.booking_id} FOR UPDATE`;
  const payment=await tx.payment.findUnique({where:{payment_id:found.payment_id}});
  if(fields.payhere_currency!==payment.currency||cents(fields.payhere_amount)!==cents(payment.amount)||(payment.gateway_payment_id&&payment.gateway_payment_id!==fields.payment_id))throw new BookingError('Payment mismatch.');
  const status=nextPaymentStatus(payment.status,fields.status_code);
  if(status===payment.status&&payment.gateway_status!==null)return;
  if(status==='completed'&&payment.status!=='completed'){
   const booking=await tx.booking.findUnique({where:{booking_id:payment.booking_id},include:bookingInclude});
   const paid=booking.payment.filter(p=>['paid','completed'].includes(p.status)).reduce((n,p)=>n+cents(p.amount),0);
   if(paid+cents(payment.amount)>cents(booking.total_amount))throw new BookingError('Payment exceeds outstanding balance.',409);
   await tx.notification.create({data:{user_id:booking.pet_owner.users.user_id,type:'payment',message:'Sandbox payment confirmed for booking #'+booking.booking_id,link:'/owner/payments'}});
  }
  const updated=await tx.payment.update({where:{payment_id:payment.payment_id},data:{status,gateway_status:fields.status_code,gateway_payment_id:fields.payment_id,transaction_ref:fields.payment_id,payment_method:fields.method?.slice(0,50)||null,...(status==='completed'&&payment.status!=='completed'?{verified_at:new Date(),invoice_number:'INV-PH-'+payment.payment_id,payment_date:new Date()}:{})}});
  await tx.finance_audit.create({data:{action:'PAYHERE_CALLBACK',entity_type:'payment',entity_id:payment.payment_id,details:{status,code:fields.status_code}}});
  if(status==='completed'&&payment.status!=='completed'){
   const booking=await tx.booking.findUnique({where:{booking_id:payment.booking_id}});
   await recordEarning(tx,updated,booking);
  }
  if(status==='chargeback'&&payment.status!=='chargeback'){
   const earning=await tx.sitter_earning.findUnique({where:{payment_id:payment.payment_id}});
   if(earning){
    await tx.sitter_earning.update({where:{earning_id:earning.earning_id},data:{earning_adjustment:earning.sitter_amount,status:earning.status==='PAID'?'PAID':'REVERSED'}});
    await tx.finance_audit.create({data:{action:'PAYMENT_CHARGEBACK',entity_type:'sitter_earning',entity_id:earning.earning_id,details:{paymentId:String(payment.payment_id)}}});
   }
   const admins=await tx.admin.findMany({select:{user_id:true}});
   if(admins.length)await tx.notification.createMany({data:admins.map(row=>({user_id:row.user_id,type:'chargeback',message:'PayHere chargeback reported for booking #'+payment.booking_id,link:'/admin/finance'}))});
  }
 },{timeout:20000});
}
