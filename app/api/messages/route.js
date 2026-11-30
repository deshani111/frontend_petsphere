import { endpoint,json } from "../../../modules/bookings/booking-http";
import { inboxActor,getMessagesInbox } from "../../../modules/messaging/messaging.service";
export const GET=endpoint(async()=>json(await getMessagesInbox(await inboxActor())));
