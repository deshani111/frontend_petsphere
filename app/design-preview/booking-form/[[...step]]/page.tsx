import {Suspense} from 'react';
import Layout from '../../payments/layout';
import {BookingProvider} from '../../../(dashboard)/owner/bookings/new/components/booking-context';
import Shell from '../../../(dashboard)/owner/bookings/new/components/booking-flow-shell';
import Services from '../../../(dashboard)/owner/bookings/new/page';
import Pets from '../../../(dashboard)/owner/bookings/new/pet/page';
import Dates from '../../../(dashboard)/owner/bookings/new/dates/page';
import Instructions from '../../../(dashboard)/owner/bookings/new/instructions/page';
export default async function Page({params}:{params:Promise<{step?:string[]}>}){const {step}=await params;const Component=step?.[0]==='pet'?Pets:step?.[0]==='dates'?Dates:step?.[0]==='instructions'?Instructions:Services;return <Layout><Suspense fallback={<p>Loading booking…</p>}><BookingProvider><Shell><Component/></Shell></BookingProvider></Suspense></Layout>;}
