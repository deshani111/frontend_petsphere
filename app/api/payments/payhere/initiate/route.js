import {endpoint,input,json,owner} from '../../../../../modules/bookings/booking-http';
import {initiate} from '../../../../../modules/payments/payhere.service';
export const POST=endpoint(async request=>json(await initiate(await owner(),await input(request))));
