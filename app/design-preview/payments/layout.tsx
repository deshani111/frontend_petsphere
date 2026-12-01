import {notFound} from 'next/navigation';
import type {ReactNode} from 'react';
import {OwnerSidebar} from '../../../components/owner-dashboard/owner-sidebar';
import {DashboardHeader} from '../../../components/owner-dashboard/dashboard-header';
export default function Layout({children}:{children:ReactNode}){if(process.env.NODE_ENV!=='development')notFound();return <div className="flex min-h-screen flex-col bg-[#fff8f7] lg:flex-row"><OwnerSidebar/><div className="min-w-0 flex-1"><DashboardHeader/>{children}</div></div>;}
