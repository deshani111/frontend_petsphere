<<<<<<< HEAD

import { BookingRefresh } from "../../../../components/bookings/booking-refresh";
import { prisma } from "../../../../lib/prisma";
import { getCurrentSession } from "../../../../lib/session";

=======
import Link from "next/link";
import { prisma } from "../../../../lib/prisma";
import { getCurrentSession } from "../../../../lib/session";
import { bookings as decoyBookings } from "../../../../lib/mock-bookings";
import { DashboardHeader } from "../../../../components/owner-dashboard/dashboard-header";
import { OwnerSidebar } from "../../../../components/owner-dashboard/owner-sidebar";
>>>>>>> origin/dev/chathurya1
import { BookingTable } from "./booking-table";
import Link from "next/link";

function formatDate(date: Date | null) {
  return date
    ? new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Colombo",
      }).format(date)
    : "Not scheduled";
}

export default async function OwnerBookingsPage() {
  const session = await getCurrentSession();

  const userId = session?.sub ? BigInt(session.sub) : null;

  const user = userId
    ? await prisma.users.findUnique({
        where: { user_id: userId },
        select: {
          first_name: true,
          last_name: true,
          pet_owner: {
            select: {
              booking: {
                orderBy: { booking_date: "desc" },
                select: {
                  booking_id: true,
                  status: true,
                  start_date: true,
                  end_date: true,
                  total_amount: true,
<<<<<<< HEAD
                  booking_pets:{select:{pet:{select:{pet_name:true}}}},
                  booking_services:{select:{service_name:true}},
                  pet: { select: { pet_name: true } },
                  service_type: { select: { name: true } },
=======
                  pet: {
                    select: {
                      pet_name: true,
                    },
                  },
                  service_type: {
                    select: {
                      name: true,
                    },
                  },
>>>>>>> origin/dev/chathurya1
                  pet_sitter: {
                    select: {
                      users: {
                        select: {
                          first_name: true,
                          last_name: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      })
    : null;

  const userName = user
    ? `${user.first_name} ${user.last_name}`
    : "Pet Owner";

  const bookings = user?.pet_owner?.booking ?? [];

  const bookingRows = bookings.map((booking) => ({
    id: booking.booking_id.toString(),
    sitter: booking.pet_sitter
      ? `${booking.pet_sitter.users.first_name} ${booking.pet_sitter.users.last_name}`
      : "Awaiting sitter",
    pet: booking.booking_pets.length ? booking.booking_pets.map(item=>item.pet.pet_name).join(", ") : booking.pet.pet_name,
    service: booking.booking_services.length ? booking.booking_services.map(item=>item.service_name).join(", ") : booking.service_type?.name || "Pet care",
    dates: `${formatDate(booking.start_date)}${
      booking.end_date
        ? ` – ${formatDate(booking.end_date)}`
        : ""
    }`,
    status: booking.status,
    amount: booking.total_amount
<<<<<<< HEAD
      ? `Rs. ${Number(booking.total_amount).toLocaleString("en-LK",{minimumFractionDigits:2,maximumFractionDigits:2})}`
      : "Not available",
=======
      ? `Rs. ${booking.total_amount.toString()}`
      : "Pending",
  }));

  // Use demo bookings only when there are no real bookings.
  const demoBookings = decoyBookings.slice(0, 4).map((booking) => ({
    id: booking.id,
    sitter: booking.sitter,
    pet: booking.pet,
    service: booking.service,
    dates: booking.dates,
    status: booking.status,
    amount: booking.price,
>>>>>>> origin/dev/chathurya1
  }));

  const displayedBookings =
    bookingRows.length > 0 ? bookingRows : demoBookings;

  return (
<<<<<<< HEAD
    <>
      <BookingRefresh />
      <main className="mx-auto max-w-6xl px-5 py-9">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#ab3d42]">
            Owner dashboard
          </p>
=======
    <div className="flex min-h-screen bg-[#fff8f7]">
      <OwnerSidebar />
>>>>>>> origin/dev/chathurya1

      <div className="min-w-0 flex-1">
        <DashboardHeader userName={userName} />

        <main className="mx-auto max-w-6xl px-5 py-9">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#ab3d42]">
                Owner dashboard
              </p>

              <h1 className="mt-2 text-3xl font-bold text-[#30272a]">
                My Bookings
              </h1>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/owner/payments"
                className="rounded-lg border border-[#ab3d42] bg-white px-5 py-3 text-sm font-semibold text-[#ab3d42] transition hover:bg-[#fff4f2]"
              >
                Payment History
              </Link>

              <Link
                href="/owner/bookings/new"
                className="rounded-lg bg-[#ab3d42] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#92343a]"
              >
                New booking
              </Link>
            </div>
          </div>

<<<<<<< HEAD
      <BookingTable bookings={bookingRows} />
    </main>
    </>
=======
          <BookingTable bookings={displayedBookings} />
        </main>
      </div>
    </div>
>>>>>>> origin/dev/chathurya1
  );
}