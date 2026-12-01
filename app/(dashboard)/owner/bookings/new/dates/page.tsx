"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock3 } from "lucide-react";
import BookingSummary from "../components/booking-summary";
import { BookingStepLink,useBooking } from "../components/booking-context";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function dateKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export default function BookingDatesPage() {
  const { draft, setDraft,services,price,quoteError,availability } = useBooking();
  const startDate=draft.startDate?new Date(draft.startDate+"T00:00:00"):null;
  const endDate=draft.endDate?new Date(draft.endDate+"T00:00:00"):null;
  const overnight=services.some(s=>draft.serviceIds.includes(s.id)&&["night","day"].includes(s.unit??""));
  const localDate=(date:Date)=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");

  const today = new Date();

  const [month, setMonth] = useState(
    new Date((startDate ?? today).getFullYear(), (startDate ?? today).getMonth(), 1)
  );

  const dropOff = draft.dropOff;
  const pickUp = draft.pickUp;

  const firstWeekday = (month.getDay() + 6) % 7;

  const totalDays = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0
  ).getDate();

  const calendarDays = Array.from(
    { length: firstWeekday + totalDays },
    (_, index) =>
      index < firstWeekday
        ? null
        : new Date(
            month.getFullYear(),
            month.getMonth(),
            index - firstWeekday + 1
          )
  );

  function selectDate(date: Date) {
    if (!startDate || endDate) {
      setDraft({ startDate: localDate(date), endDate: null });
      return;
    }

    if (date.getTime() < startDate.getTime()) {
      setDraft({ startDate: localDate(date), endDate: null });
      return;
    }

    setDraft({ endDate: localDate(date) });
  }

  function inRange(date: Date) {
    return Boolean(
      startDate &&
        endDate &&
        date.getTime() >= startDate.getTime() &&
        date.getTime() <= endDate.getTime()
    );
  }

  return (
    <div className="booking-content-grid">
      <section className="min-w-0">
        <h1 className="m-0 text-[21px] font-bold tracking-[-.8px]">
          When do you need care?
        </h1>

        <p className="mb-5 mt-2 text-[13px] text-[#7c7071]">
          Select the dates and times for your companion&apos;s boarding
          experience.
        </p>

        <div className="rounded-[16px] border border-[#e9cfcd] bg-white p-4 sm:p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <strong className="text-[16px]">
                {monthNames[month.getMonth()]} {month.getFullYear()}
              </strong>

              <button
                type="button"
                onClick={() =>
                  setMonth(
                    new Date(
                      month.getFullYear(),
                      month.getMonth() - 1,
                      1
                    )
                  )
                }
                aria-label="Previous month"
                className="grid h-8 w-8 place-items-center rounded-full border border-[#ead5d3] text-[11px] text-[#A13D3F]"
              >
                ‹
              </button>

              <button
                type="button"
                onClick={() =>
                  setMonth(
                    new Date(
                      month.getFullYear(),
                      month.getMonth() + 1,
                      1
                    )
                  )
                }
                aria-label="Next month"
                className="grid h-8 w-8 place-items-center rounded-full border border-[#ead5d3] text-[11px] text-[#A13D3F]"
              >
                ›
              </button>
            </div>

            <span className="rounded-full border border-[#f5dedb] bg-[#fff0ef] px-2.5 py-1 text-[10px] font-medium text-[#A13D3F]">
              <i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#A13D3F]" />
              Selected Range
            </span>
          </div>

          <div className="grid grid-cols-7 text-center">
            {weekdays.map((day) => (
              <span
                key={day}
                className="mb-3 text-[11px] font-medium uppercase tracking-[.4px] text-[#a39798]"
              >
                {day}
              </span>
            ))}

            {calendarDays.map((date, index) => {
              if (!date) {
                return (
                  <span
                    key={`empty-${index}`}
                    className="h-12 sm:h-16"
                  />
                );
              }

              const key = dateKey(date);
              const isStart = Boolean(
                startDate && key === dateKey(startDate)
              );
              const isEnd = Boolean(
                endDate && key === dateKey(endDate)
              );
              const selected = isStart || isEnd;
              const unavailable=availability.blocked.includes(localDate(date))||(availability.weekly.length>0&&!availability.weekly.some(rule=>rule.weekday===date.getDay()&&rule.is_available));
              const past = localDate(date)<localDate(today);

              return (
                <button
                  key={key}
                  type="button"
                  title={unavailable?"The sitter is unavailable on this date.":undefined} disabled={past||unavailable} onClick={() => selectDate(date)}
                  aria-pressed={selected}
                  aria-label={`${monthNames[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`}
                  className={`disabled:opacity-30 relative my-1 h-10 text-[13px] sm:my-2 sm:h-12 ${
                    inRange(date) ? "bg-[#fce4e1]" : ""
                  } ${isStart || index % 7 === 0 ? "rounded-l-full" : ""} ${
                    isEnd || index % 7 === 6 ? "rounded-r-full" : ""
                  }`}
                >
                  <span
                    className={`relative z-10 inline-grid h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-full ${
                      selected
                        ? "bg-[#A13D3F] font-bold text-white shadow-[0_3px_6px_rgba(161,61,63,.2)]"
                        : "hover:bg-[#fff0ef]"
                    }`}
                  >
                    {date.getDate()}
                  </span>
                </button>
              );
            })}
          </div>

          <div className={(!overnight?"hidden ":"")+"mt-5 grid gap-4 border-t border-[#efdcda] pt-5 sm:grid-cols-2"}>
            <label className="text-[12px] text-[#776b6c]">
              Estimated Drop-off

              <span className="relative mt-2 block">
                <Clock3 size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#b74b4e]" />
              <select
                value={dropOff}
                onChange={(event) =>
                  setDraft({ dropOff: event.target.value })
                }
                className="block h-10 w-full rounded-[8px] border border-[#e6cfcd] bg-[#fff4f2] pl-9 pr-2 text-[12px] text-[#493d3e] outline-none focus:border-[#A13D3F] focus:ring-1 focus:ring-[#A13D3F]"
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
                value={pickUp}
                onChange={(event) =>
                  setDraft({ pickUp: event.target.value })
                }
                className="block h-10 w-full rounded-[8px] border border-[#e6cfcd] bg-[#fff4f2] pl-9 pr-2 text-[12px] text-[#493d3e] outline-none focus:border-[#A13D3F] focus:ring-1 focus:ring-[#A13D3F]"
              >
                <option value="16:00">04:00 PM</option>
                <option value="17:00">05:00 PM</option>
                <option value="18:00">06:00 PM</option>
              </select>
              </span>
            </label>
          </div>
        </div>

        <div className="mt-4 grid gap-3">
          {services.filter(service=>draft.serviceIds.includes(service.id)&&!["night","day"].includes(service.unit??"")).map(service=>{
            const schedule=draft.schedules[service.id]??{date:draft.startDate??"",time:"09:00",duration:service.duration};
            return <fieldset key={service.id} className="rounded-xl border border-[#e9cfcd] bg-white p-4">
              <legend className="px-1 text-sm font-semibold">{service.name} appointment</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-xs">Date<input type="date" min={draft.startDate??undefined} max={draft.endDate??draft.startDate??undefined} value={schedule.date} className="mt-1 w-full rounded border p-2" onChange={event=>setDraft({schedules:{...draft.schedules,[service.id]:{...schedule,date:event.target.value}}})}/></label>
                <label className="text-xs">Start time<input type="time" value={schedule.time} className="mt-1 w-full rounded border p-2" onChange={event=>setDraft({schedules:{...draft.schedules,[service.id]:{...schedule,time:event.target.value}}})}/></label>
                {service.unit==="hour"?<label className="text-xs">Hours<input type="number" min="1" max="12" value={schedule.duration/60} className="mt-1 w-full rounded border p-2" onChange={event=>setDraft({schedules:{...draft.schedules,[service.id]:{...schedule,duration:Number(event.target.value)*60}}})}/></label>:<p className="text-xs">{service.duration} minutes · one appointment</p>}
              </div>
              {!draft.schedules[service.id]&&<button type="button" className="mt-2 text-xs text-[#a13d3f] underline" onClick={()=>setDraft({schedules:{...draft.schedules,[service.id]:schedule}})}>Use this appointment</button>}
            </fieldset>;
          })}
          {quoteError&&<p className="text-xs text-[#a13d3f]">{quoteError}</p>}
        </div>

        <div className="mt-8 flex items-center justify-between px-1">
          <Link
            href="/owner/bookings"
            className="text-[13px] text-[#A13D3F]"
          >
            Cancel
          </Link>

          <div className="flex gap-3">
            <BookingStepLink step="pet"
              className="rounded-[9px] border border-[#DCC0BF] px-5 py-3 text-[13px] text-[#A13D3F]"
            >
              ← Previous
            </BookingStepLink>

            {price ? (
              <BookingStepLink step="instructions"
                className="rounded-[9px] bg-[#A13D3F] px-6 py-3 text-[13px] font-bold text-white shadow-[0_5px_10px_rgba(161,61,63,.17)]"
              >
                Next →
              </BookingStepLink>
            ) : (
              <span className="rounded-[9px] bg-[#e8c9c6] px-6 py-3 text-[13px] text-white">
                Select a date
              </span>
            )}
          </div>
        </div>
      </section>

      <BookingSummary />
    </div>
  );
}
