import {createHash,timingSafeEqual} from 'node:crypto';
export const sandboxEndpoint='https://sandbox.payhere.lk/pay/checkout';
export const md5=value=>createHash('md5').update(value).digest('hex').toUpperCase();
export const checkoutHash=(merchant,order,amount,secret)=>md5(merchant+order+amount+'LKR'+md5(secret));
export function verifySignature(fields,merchant,secret){
 const expected=md5(fields.merchant_id+fields.order_id+fields.payhere_amount+fields.payhere_currency+fields.status_code+md5(secret));
 return fields.merchant_id===merchant&&/^[A-Fa-f0-9]{32}$/.test(fields.md5sig??'')&&timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(fields.md5sig,'hex'));
}
export const nextPaymentStatus=(current,code)=>current==='chargeback'?'chargeback':code==='-3'?'chargeback':current==='refunded'?'refunded':current==='completed'?'completed':code==='2'?'completed':current!=='pending'?current:({'0':'pending','-1':'cancelled','-2':'failed'})[code];
