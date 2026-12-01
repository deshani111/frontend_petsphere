import { getCurrentSession } from "../../../../lib/session";
import { listUserNotifications,markUserNotificationsRead } from "../../../../modules/notifications/notification.service";
import { BookingError } from "../../../../modules/bookings/booking-rules.mjs";
import { endpoint,input,json } from "../../../../modules/bookings/booking-http";
async function user() {
  const session=await getCurrentSession();
  if(session?.role!=="pet_owner")throw new BookingError("Owner access is required.",401);
  return BigInt(session.sub);
}
export const GET=endpoint(async ()=>json({notifications:await listUserNotifications(await user())}));
export const PATCH=endpoint(async request=>{
  const id=await user(),body=await input(request),result=await markUserNotificationsRead(id,body.id);
  if(result.error)throw new BookingError(result.error);
  return json({ok:true});
});
