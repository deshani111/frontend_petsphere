"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock3 } from "lucide-react";
import BookingSummary from "../components/booking-summary";
import { BookingStepLink, useBooking } from "../components/booking-context";
import { serviceDateMode, todayLocal } from "../../../../../../modules/bookings/booking-rules.mjs";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const dateKey = (date: Date) => date.toISOString().slice(0, 10);
const parseDate = (value: string) => new Date(`${value}T00:00:00Z`);
const addDays = (value: string, days: number) => dateKey(new Date(parseDate(value).getTime() + days * 86400000));
const dateLabel = (value: string) => parseDate(value).toLocaleDateString("en-LK", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Colombo",
});

export default function BookingDatesPage() {
  const { draft, setDraft, services, price, quoteError, availability } = useBooking();
  const selectedServices = services.filter((service) => draft.serviceIds.includes(service.id));
  const rangeServices = selectedServices.filter((service) => serviceDateMode(service.name, service.unit) === "range");
  const sessionServices = selectedServices.filter((service) => serviceDateMode(service.name, service.unit) === "session");
  const hasRange = rangeServices.length > 0;
  const today = todayLocal();
  const [month, setMonth] = useState(() => {
    const initial = parseDate(draft.startDate ?? today);
    return new Date(Date.UTC(initial.getUTCFullYear(), initial.getUTCMonth(), 1));
  });

  const firstWeekday = (month.getUTCDay() + 6) % 7;
  const totalDays = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const calendarDays = Array.from({ length: firstWeekday + totalDays }, (_, index) =>
    index < firstWeekday
      ? null
      : new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), index - firstWeekday + 1)),
  );
  const lastAllowedDate = draft.startDate ? addDays(draft.startDate, 90) : undefined;
  const previousMonth = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() - 1, 1));
  const canGoPrevious = dateKey(previousMonth) >= `${today.slice(0, 7)}-01`;

  function selectRangeDate(date: Date) {
    const selected = dateKey(date);
    if (!draft.startDate || draft.endDate || selected < draft.startDate) {
      setDraft({ startDate: selected, endDate: null });
      return;
    }
    setDraft({ endDate: selected });
  }

  function updateSession(serviceId: string, schedule: { date: string; time: string; duration: number }, patch: Partial<typeof schedule>) {
    setDraft({
      schedules: {
        ...draft.schedules,
        [serviceId]: { ...schedule, ...patch },
      },
    });
  }

  return (
    <div className="booking-content-grid">
      <section className="min-w-0">
        <h1 className="m-0 text-[21px] font-bold tracking-[-.8px]">
          When do you need care?
        </h1>
        <p className="mb-5 mt-2 text-[13px] text-[#7c7071]">
          {hasRange
            ? "Choose an inclusive date range for sitting or boarding. Any selected session services have their own appointment date."
            : "Choose one appointment date for each selected session service."}
        </p>

        {hasRange && (
          <div className="rounded-[16px] border border-[#e9cfcd] bg-white p-4 sm:p-6">
            <h2 className="text-sm font-semibold">
              {rangeServices.map((service) => service.name).join(" and ")} · Per day
            </h2>
            <p className="mb-4 mt-1 text-xs text-[#7c7071]">
              Both the start and end dates are billable. Select the dates in either field or on the calendar.
            </p>

            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-[#776b6c]">
                Start date
                <input
                  type="date"
                  required
                  min={today}
                  max={lastAllowedDate}
                  value={draft.startDate ?? ""}
                  onChange={(event) => {
                    const value = event.target.value || null;
                    if (value) {
                      const selected = parseDate(value);
                      setMonth(new Date(Date.UTC(selected.getUTCFullYear(), selected.getUTCMonth(), 1)));
                    }
                    setDraft({
                      startDate: value,
                      endDate: value && draft.endDate && draft.endDate < value ? null : draft.endDate,
                    });
                  }}
                  className="mt-1 block w-full rounded-lg border border-[#e6cfcd] p-2 text-sm"
                />
              </label>
              <label className="text-xs text-[#776b6c]">
                End date
                <input
                  type="date"
                  required
                  min={draft.startDate ?? today}
                  max={lastAllowedDate}
                  value={draft.endDate ?? ""}
                  onChange={(event) => setDraft({ endDate: event.target.value || null })}
                  className="mt-1 block w-full rounded-lg border border-[#e6cfcd] p-2 text-sm"
                />
              </label>
            </div>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <strong className="text-[16px]">
                  {monthNames[month.getUTCMonth()]} {month.getUTCFullYear()}
                </strong>
                <button
                  type="button"
                  disabled={!canGoPrevious}
                  onClick={() => setMonth(previousMonth)}
                  aria-label="Previous month"
                  className="grid h-8 w-8 place-items-center rounded-full border border-[#ead5d3] text-[11px] text-[#A13D3F] disabled:opacity-40"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => setMonth(new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1)))}
                  aria-label="Next month"
                  className="grid h-8 w-8 place-items-center rounded-full border border-[#ead5d3] text-[11px] text-[#A13D3F]"
                >
                  ›
                </button>
              </div>
              <span className="rounded-full border border-[#f5dedb] bg-[#fff0ef] px-2.5 py-1 text-[10px] font-medium text-[#A13D3F]">
                Select start, then end
              </span>
            </div>

            <div className="grid grid-cols-7 text-center">
              {weekdays.map((day) => (
                <span key={day} className="mb-3 text-[11px] font-medium uppercase tracking-[.4px] text-[#a39798]">
                  {day}
                </span>
              ))}
              {calendarDays.map((date, index) => {
                if (!date) return <span key={`empty-${index}`} className="h-12 sm:h-16" />;
                const key = dateKey(date);
                const isStart = key === draft.startDate;
                const isEnd = key === draft.endDate;
                const selected = isStart || isEnd;
                const unavailable = availability.blocked.includes(key) ||
                  (availability.weekly.length > 0 && !availability.weekly.some((rule) => rule.weekday === date.getUTCDay() && rule.is_available));
                const past = key < today;
                const tooFar = Boolean(draft.startDate && key > addDays(draft.startDate, 90));
                const inRange = Boolean(draft.startDate && draft.endDate && key >= draft.startDate && key <= draft.endDate);
                return (
                  <button
                    key={key}
                    type="button"
                    title={unavailable ? "The sitter is unavailable on this date." : undefined}
                    disabled={past || unavailable || tooFar}
                    onClick={() => selectRangeDate(date)}
                    aria-pressed={selected}
                    aria-label={`${monthNames[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`}
                    className={`relative my-1 h-10 text-[13px] disabled:opacity-30 sm:my-2 sm:h-12 ${inRange ? "bg-[#fce4e1]" : ""} ${isStart ? "rounded-l-full" : ""} ${isEnd ? "rounded-r-full" : ""}`}
                  >
                    <span className={`relative z-10 inline-grid h-8 w-8 place-items-center rounded-full sm:h-9 sm:w-9 ${selected ? "bg-[#A13D3F] font-bold text-white shadow-[0_3px_6px_rgba(161,61,63,.2)]" : "hover:bg-[#fff0ef]"}`}>
                      {date.getUTCDate()}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-4 text-xs text-[#74696a]" aria-live="polite">
              {draft.startDate
                ? `${dateLabel(draft.startDate)}${draft.endDate ? ` – ${dateLabel(draft.endDate)} · ${Math.floor((parseDate(draft.endDate).getTime() - parseDate(draft.startDate).getTime()) / 86400000) + 1} billable days` : " – select an end date"}`
                : "Select a start date and an end date."}
            </p>

            <div className="mt-5 grid gap-4 border-t border-[#efdcda] pt-5 sm:grid-cols-2">
              <label className="text-[12px] text-[#776b6c]">
                Estimated Drop-off
                <span className="relative mt-2 block">
                  <Clock3 size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#b74b4e]" />
                  <select
                    value={draft.dropOff}
                    onChange={(event) => setDraft({ dropOff: event.target.value })}
                    className="block h-10 w-full rounded-[8px] border border-[#e6cfcd] bg-[#fff4f2] pl-9 pr-2 text-[12px] text-[#493d3e]"
                  >
                    <option value="09:00">09:00 AM</option>
                    <option value="10:00">10:00 AM</option>
                    <option value="11:00">11:00 AM</option>
                  </select>
                </span>
              </label>
              <label className="text-[12px] text-[#776b6c]">
                Estimated Pick-up
                <span className="relative mt-2 block">
                  <Clock3 size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#b74b4e]" />
                  <select
                    value={draft.pickUp}
                    onChange={(event) => setDraft({ pickUp: event.target.value })}
                    className="block h-10 w-full rounded-[8px] border border-[#e6cfcd] bg-[#fff4f2] pl-9 pr-2 text-[12px] text-[#493d3e]"
                  >
                    <option value="16:00">04:00 PM</option>
                    <option value="17:00">05:00 PM</option>
                    <option value="18:00">06:00 PM</option>
                  </select>
                </span>
              </label>
            </div>
          </div>
        )}

        {sessionServices.length > 0 && (
          <div className="mt-4 grid gap-3">
            {sessionServices.map((service) => {
              const schedule = draft.schedules[service.id] ?? {
                date: "",
                time: "09:00",
                duration: service.duration,
              };
              return (
                <fieldset key={service.id} className="rounded-xl border border-[#e9cfcd] bg-white p-4">
                  <legend className="px-1 text-sm font-semibold">{service.name} · Per session</legend>
                  <p className="mb-3 text-xs text-[#7c7071]">
                    Choose one appointment date and start time. This service is priced once per session.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs">
                      Session date
                      <input
                        type="date"
                        required
                        min={today}
                        value={schedule.date}
                        onChange={(event) => updateSession(service.id, schedule, { date: event.target.value })}
                        className="mt-1 w-full rounded border p-2"
                      />
                    </label>
                    <label className="text-xs">
                      Start time
                      <input
                        type="time"
                        required
                        value={schedule.time}
                        onChange={(event) => updateSession(service.id, schedule, { time: event.target.value })}
                        className="mt-1 w-full rounded border p-2"
                      />
                    </label>
                    {service.unit === "hour" ? (
                      <label className="text-xs">
                        Hours
                        <input
                          type="number"
                          min="1"
                          max="12"
                          value={schedule.duration / 60}
                          onChange={(event) => updateSession(service.id, schedule, { duration: Number(event.target.value) * 60 })}
                          className="mt-1 w-full rounded border p-2"
                        />
                      </label>
                    ) : (
                      <p className="text-xs text-[#7c7071]">{service.duration} minutes · one appointment</p>
                    )}
                  </div>
                </fieldset>
              );
            })}
          </div>
        )}

        {quoteError && <p role="alert" className="mt-3 text-xs text-[#a13d3f]">{quoteError}</p>}

        <div className="mt-8 flex items-center justify-between px-1">
          <Link href="/owner/bookings" className="text-[13px] text-[#A13D3F]">
            Cancel
          </Link>
          <div className="flex gap-3">
            <BookingStepLink step="pet" className="rounded-[9px] border border-[#DCC0BF] px-5 py-3 text-[13px] text-[#A13D3F]">
              ← Previous
            </BookingStepLink>
            {price ? (
              <BookingStepLink step="instructions" className="rounded-[9px] bg-[#A13D3F] px-6 py-3 text-[13px] font-bold text-white shadow-[0_5px_10px_rgba(161,61,63,.17)]">
                Next →
              </BookingStepLink>
            ) : (
              <span className="rounded-[9px] bg-[#e8c9c6] px-6 py-3 text-[13px] text-white">
                {hasRange ? "Select dates" : "Select session dates"}
              </span>
            )}
          </div>
        </div>
      </section>
      <BookingSummary />
    </div>
  );
}
