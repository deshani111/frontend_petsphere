"use client";

import { CalendarDays, Heart, Home } from "lucide-react";
import { usePathname } from "next/navigation";
import { BookingStepLink, useBooking } from "./booking-context";
import { bookingDate, bookingTime } from "../../../../../../lib/booking-display";
import { serviceDateMode } from "../../../../../../modules/bookings/booking-rules.mjs";

export const currency = (value: string) =>
  "Rs. " +
  Number(value).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function BookingSummary() {
  const {
    draft,
    services,
    pets,
    sitter,
    price,
    quoting,
    quoteError,
    submit,
    submitting,
  } = useBooking();
  const path = usePathname();
  const selectedServices = services.filter(
    (service) =>
      service.bookable && draft.serviceIds.includes(service.id)
  );
  const selectedPets = pets.filter(
    (pet) =>
      pet.eligibility.eligible &&
      draft.petIds.includes(String(pet.pet_id))
  );

  return (
    <aside className="booking-summary w-full min-w-0 self-start rounded-[14px] bg-white p-4 shadow-[0_3px_18px_rgba(68,38,39,.05)] md:p-5">
      <h2 className="mb-2 text-[17px] font-bold">Booking Summary</h2>
      <p className="mb-5 text-xs text-[#74696a]">{sitter.name}</p>

      <div className="mb-4 flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[9px] bg-[#ffe3df] text-[#A13D3F]">
          <Home size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <small className="text-[9px] text-[#887d7e]">SERVICES</small>
          {selectedServices.map((service) => (
            <div key={service.id} className="mt-1">
              <b className="text-[13px]">{service.name}</b>
              <p className="text-[10px] text-[#74696a]">
                {service.price ? currency(service.price) : "Unavailable"} / {service.unit} ·{" "}
                {service.basis === "pet" ? "per pet" : "per booking"}
              </p>
            </div>
          ))}
          {!selectedServices.length && (
            <p className="text-xs">Choose services</p>
          )}
        </div>
      </div>

      <div className="mb-4 flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[9px] bg-[#fce9e9] text-[#A13D3F]">
          <Heart size={19} aria-hidden="true" />
        </span>
        <div>
          <small className="text-[9px] text-[#887d7e]">PETS</small>
          {selectedPets.map((pet) => (
            <b key={pet.pet_id} className="block text-[13px]">
              {pet.pet_name}
            </b>
          ))}
          {!selectedPets.length && <p className="text-xs">Choose pets</p>}
        </div>
      </div>

      <div className="mb-4 flex gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[9px] bg-[#d9f5e8] text-[#168866]">
          <CalendarDays size={19} aria-hidden="true" />
        </span>
        <div>
          <small className="text-[9px] text-[#887d7e]">SCHEDULE</small>
          {selectedServices.map((service) => {
            const range = serviceDateMode(service.name, service.unit) === "range";
            const schedule = draft.schedules[service.id];
            const selectedDate = range
              ? draft.startDate && draft.endDate
                ? `${bookingDate(draft.startDate)} – ${bookingDate(draft.endDate)}`
                : "Select start and end dates"
              : schedule?.date
                ? bookingDate(schedule.date)
                : "Select one session date";
            return (
              <p key={service.id} className="mt-1 text-[11px]">
                <b>{service.name}:</b> {selectedDate}
              </p>
            );
          })}
          {!selectedServices.length && <p className="text-xs">Choose a service first</p>}
        </div>
      </div>

      <div
        className="border-t border-[#f0e3e1] pt-4 text-[11px] text-[#736767]"
        aria-live="polite"
      >
        {price?.lines.map((line) => (
          <div key={line.serviceId} className="mb-3">
            <p className="flex justify-between gap-2">
              <span>
                {line.name} · {line.unit === "day"
                  ? `${line.quantity} billable ${line.quantity === 1 ? "day" : "days"}`
                  : "one session"}
                {line.basis === "pet"
                  ? ` × ${line.petMultiplier} pets`
                  : ""}
              </span>
              <b className="shrink-0 whitespace-nowrap">
                {currency(line.total)}
              </b>
            </p>
            <p className="mt-1 text-[10px]">
              {line.unit === "day"
                ? `Daily rate: ${currency(line.price)} · ${bookingDate(line.startsAt)} – ${bookingDate(line.endsAt)}`
                : `Session rate: ${currency(line.price)} · ${bookingTime(line.startsAt)}`}
            </p>
          </div>
        ))}
        <p className="flex justify-between">
          <span>Service fee</span>
          <b>{currency(price?.fee ?? "0")}</b>
        </p>
        <p className="mt-3 flex flex-wrap justify-between gap-2 border-t border-[#f0e3e1] pt-3 text-[17px] font-bold text-[#A13D3F]">
          <span>Total</span>
          <b className="whitespace-nowrap">
            {quoting ? "Calculating…" : price ? currency(price.total) : "—"}
          </b>
        </p>
        {!price && (
          <p className="mt-2 text-xs">
            {quoting
              ? "Checking prices and availability…"
              : quoteError || "Complete selections to see your total."}
          </p>
        )}
      </div>

      {path.endsWith("/instructions") ? (
        <button
          type="button"
          onClick={() => void submit()}
          disabled={submitting || quoting || !price}
          className="mt-4 h-11 w-full rounded-lg bg-[#A13D3F] text-xs font-bold text-white disabled:opacity-50"
        >
          {submitting ? "Requesting…" : "Confirm Booking →"}
        </button>
      ) : (
        <BookingStepLink
          step={
            path.endsWith("/pet")
              ? "dates"
              : path.endsWith("/dates")
                ? "instructions"
                : "pet"
          }
          disabled={
            !draft.serviceIds.length ||
            (path.endsWith("/pet") && !draft.petIds.length) ||
            (path.endsWith("/dates") && !price)
          }
          className="mt-4 h-11 w-full rounded-lg bg-[#A13D3F] text-xs font-bold text-white disabled:opacity-50"
        >
          Continue →
        </BookingStepLink>
      )}
    </aside>
  );
}
