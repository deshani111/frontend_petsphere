"use client";

import Link from "next/link";
import BookingSummary,{currency} from "./components/booking-summary";
import { BookingStepLink,useBooking, type ServiceId } from "./components/booking-context";

function ServiceIcon({ service }: { service: ServiceId }) {
  const shared = "h-4 w-4 fill-none stroke-current";

  if (service === "boarding") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={shared}
        strokeWidth="2"
      >
        <path d="m4 11 8-6 8 6v8a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8Z" />
      </svg>
    );
  }

  if (service === "walking") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={shared}
        strokeWidth="2"
      >
        <circle cx="12" cy="5" r="2" />
        <path d="m10 21 2-7-3-3 2-3 2 2 3-1m-5 5 4 7" />
      </svg>
    );
  }

  if (service === "grooming") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={shared}
        strokeWidth="2"
      >
        <circle cx="6" cy="7" r="3" />
        <circle cx="6" cy="17" r="3" />
        <path d="m8.5 9 11-5m-11 7 11 9m-11-2 6-5" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={shared}
      strokeWidth="2"
    >
      <path d="m3 10 9-5 9 5-9 5-9-5Zm4 3v4c0 1.5 2.2 2.5 5 2.5s5-1 5-2.5v-4" />
    </svg>
  );
}

export default function NewBookingPage() {
  const { draft, setDraft,services } = useBooking();
  return (
    <div className="booking-content-grid">
      <section className="min-w-0">
        <h1 className="m-0 text-[19px] font-bold tracking-[-.8px] md:text-[21px]">
          What service are you looking for?
        </h1>

        <p className="mb-4 mt-1.5 text-[12px] text-[#7c7071]">
          Select one or more services offered by your sitter.
        </p>

        {!services.some(s=>s.bookable) && <p className="mb-4 text-sm">This sitter has no bookable services.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {services.map((service) => {
            const isSelected = service.bookable&&draft.serviceIds.includes(service.id);

            return (
              <button
                type="button"
                key={service.id}
                disabled={!service.bookable} onClick={() => setDraft({ serviceIds: isSelected ? draft.serviceIds.filter(id=>id!==service.id) : [...draft.serviceIds,service.id] })}
                className={`relative min-h-[220px] overflow-hidden rounded-[11px] border bg-white p-3.5 text-left text-[#292323] transition hover:border-[#A13D3F] disabled:bg-[#f4f4f4] disabled:text-[#737373] disabled:border-[#dedede] disabled:cursor-not-allowed ${
                  isSelected
                    ? "border-[#A13D3F] shadow-[inset_0_0_0_1px_#A13D3F]"
                    : "border-[#e9cfcd]"
                }`}
                aria-pressed={isSelected}
              >
                <span className="absolute left-3.5 top-3.5 grid h-7 w-7 place-items-center rounded-[7px] " style={{background:service.bookable?"#fae6e3":"#e9e9e9",color:service.bookable?"#b23f43":"#737373"}}>
                  <ServiceIcon service={service.name.toLowerCase()} />
                </span>

                <span
                  className={`absolute right-3 top-3 grid h-4 w-4 place-items-center rounded-full border text-[9px] ${
                    isSelected
                      ? "border-[#b23f43] bg-[#b23f43] text-white"
                      : "border-[#DCC0BF] bg-white text-transparent"
                  }`}
                >
                  {isSelected ? "✓" : ""}
                </span>

                <strong className="mt-10 block text-[14px]">
                  {service.name}
                </strong>

                <p className="mb-10 mt-2 text-[12px] leading-[1.45] text-[#675c5d]">
                  {service.bookable?service.description:service.reason}
                </p>

                <b
                  className={`absolute bottom-3.5 text-[13px] ${
                    isSelected ? "text-[#b23f43]" : ""
                  }`}
                >
                  {service.bookable&&service.price?currency(service.price):"Unavailable"}
                  <em hidden={!service.bookable} className="ml-1 text-[10px] font-normal not-italic text-[#6d6263]">
                    / {service.unit} · {service.basis==="pet"?"per pet":"per booking"}
                  </em>
                </b>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between px-1">
          <Link
            href="/owner/bookings"
            className="text-[12px] text-[#675c5d]"
          >
            Cancel
          </Link>

<<<<<<< HEAD
          <BookingStepLink step="pet" disabled={!draft.serviceIds.length}
            className="rounded-[7px] bg-[#A13D3F] px-4 py-2 text-[9px] font-bold text-white shadow-[0_5px_10px_rgba(161,61,63,.17)]"
=======
          <Link
            href="/owner/bookings/new/pet"
            className="rounded-[7px] bg-[#A13D3F] px-4 py-2 text-[11px] font-bold text-white shadow-[0_5px_10px_rgba(161,61,63,.17)] transition hover:bg-[#923638]"
>>>>>>> origin/dev/chathurya1
          >
            Next <span className="ml-[5px] text-[13px]">→</span>
          </BookingStepLink>
        </div>
      </section>

      <BookingSummary />
    </div>
  );
}