export class BookingError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function identifier(value) {
  if (typeof value !== "string" || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) throw new BookingError("Invalid identifier.");
  return BigInt(value);
}
export function uuid(value) {
  if (typeof value !== "string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) throw new BookingError("Invalid booking draft.");
  return value;
}
export function dateValue(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BookingError("Select a valid date.");
  const date = new Date(value + "T00:00:00Z");
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) throw new BookingError("Select a valid date.");
  return date;
}
export function clock(value) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new BookingError("Select a valid time.");
  return Number(value.slice(0,2)) * 60 + Number(value.slice(3));
}
export function unitOf(value) {
  const unit = String(value).trim().toLowerCase().replace(/^per\s+|^\/\s*/, "").replace(/s$/, "");
  return ({night:"night", day:"day", hour:"hour", session:"session", appointment:"session", visit:"session"})[unit] ?? null;
}
const RANGE_SERVICES = new Set(["pet sitting","sitting","pet boarding","boarding"]);
const SESSION_SERVICES = new Set(["pet walking","dog walking","walking","dog training","pet training","training","pet grooming","grooming"]);
function serviceName(value) { return String(value ?? "").trim().toLowerCase().replace(/\s+/g," "); }
export function serviceDateMode(name, pricingUnit) {
  const normalized = serviceName(name);
  if (RANGE_SERVICES.has(normalized)) return "range";
  if (SESSION_SERVICES.has(normalized)) return "session";
  const unit = unitOf(pricingUnit);
  return ["day","night"].includes(unit) ? "range" : unit ? "session" : null;
}
export function pricingUnitForService(name, pricingUnit) {
  const normalized = serviceName(name);
  if (RANGE_SERVICES.has(normalized)) return "day";
  if (SESSION_SERVICES.has(normalized)) return "session";
  return unitOf(pricingUnit);
}
export function pricingBasisForService(name, basis) {
  const normalized = serviceName(name);
  return RANGE_SERVICES.has(normalized) || SESSION_SERVICES.has(normalized) ? "booking" : basis;
}
export function inclusiveDayCount(startDate, endDate) {
  const start = dateValue(startDate), end = dateValue(endDate);
  if (end < start) throw new BookingError("The end date must be on or after the start date.");
  return Math.floor((+end - +start) / 86400000) + 1;
}
export function cents(value) {
  const text = String(value);
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new BookingError("A sitter price is not configured correctly.", 409);
  const [whole, fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2,"0"));
}
export function money(value) { return (value / 100).toFixed(2); }
export function sanitizeDraft(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new BookingError("Invalid booking form.");
  const ids = (value, max) => {
    if (!Array.isArray(value) || value.length > max) throw new BookingError("Too many selections.");
    const result = value.map((id) => String(identifier(id)));
    if (new Set(result).size !== result.length) throw new BookingError("Remove duplicate selections.");
    return result;
  };
  const text = (value, max = 2000) => {
    if (value === undefined || value === null) return "";
    if (typeof value !== "string" || value.length > max) throw new BookingError("Care notes are too long.");
    return value.trim();
  };
  const notes = (value) => Object.fromEntries(["behaviour","health","emergency"].map((key) => [key,text(value?.[key])]));
  const serviceIds = ids(input.serviceIds ?? [],10), petIds = ids(input.petIds ?? [],10);
  const schedules = {};
  for (const id of serviceIds) {
    const item = input.schedules?.[id];
    if (item) {
      const duration = Number(item.duration);
      if (!Number.isInteger(duration) || duration < 15 || duration > 720) throw new BookingError("Choose a duration from 15 minutes to 12 hours.");
      schedules[id] = { date: item.date ? dateValue(item.date).toISOString().slice(0,10) : "", time: item.time ? (clock(item.time),item.time) : "", duration };
    }
  }
  const petNotes = {};
  for (const id of petIds) if (input.petNotes?.[id]) petNotes[id] = notes(input.petNotes[id]);
  return {
    serviceIds, petIds, schedules, petNotes, notes: notes(input.notes),
    startDate: input.startDate ? dateValue(input.startDate).toISOString().slice(0,10) : null,
    endDate: input.endDate ? dateValue(input.endDate).toISOString().slice(0,10) : null,
    dropOff: input.dropOff ? (clock(input.dropOff),input.dropOff) : "09:00",
    pickUp: input.pickUp ? (clock(input.pickUp),input.pickUp) : "17:00",
  };
}
export function instant(date, time) { return new Date(date + "T" + time + ":00+05:30"); }
export function todayLocal(now = new Date()) { return new Date(+now + 330 * 60000).toISOString().slice(0,10); }
export function calculateLines(draft, offerings, now = new Date()) {
  if (!draft.serviceIds.length || !draft.petIds.length) throw new BookingError("Select at least one service and pet.");
  const selected = draft.serviceIds.map((id) => {
    const offering = offerings.find((item) => String(item.service_type_id) === id && item.is_active);
    if (!offering) throw new BookingError("One of the selected services is no longer offered.",409);
    const mode = serviceDateMode(offering.service_type.name,offering.pricing_unit);
    const unit = pricingUnitForService(offering.service_type.name,offering.pricing_unit);
    const basis = pricingBasisForService(offering.service_type.name,offering.pricing_basis);
    if (!mode || !unit || !["booking","pet"].includes(basis)) throw new BookingError("The sitter needs to configure this service's pricing.",409);
    return {id,offering,mode,unit,basis};
  });
  const hasRange = selected.some(item=>item.mode==="range");
  let start=null,end=null;
  if(hasRange) {
    if(!draft.startDate||!draft.endDate)throw new BookingError("Select both a start date and an end date for sitting or boarding.");
    start=dateValue(draft.startDate);end=dateValue(draft.endDate);
    if(draft.startDate<todayLocal(now)||end<start||+end-+start>90*86400000)throw new BookingError("Choose valid future dates within a 90-day range.");
  } else if(draft.startDate||draft.endDate) {
    throw new BookingError("Session services require individual appointment dates, not a date range.");
  }
  const lines = selected.map(({id,offering,mode,unit,basis}) => {
    const range = mode==="range";
    let quantity, startsAt, endsAt;
    if (range) {
      quantity = unit === "day"
        ? inclusiveDayCount(draft.startDate,draft.endDate)
        : Math.round((+end - +start) / 86400000);
      if (quantity < 1) throw new BookingError("Choose an end date after the start date.");
      startsAt = instant(draft.startDate,draft.dropOff);
      endsAt = instant(draft.endDate,draft.pickUp);
    } else {
      const schedule = draft.schedules[id];
      if (!schedule?.date || !schedule.time) throw new BookingError("Choose one appointment date and time for each session service.");
      if(schedule.date<todayLocal(now))throw new BookingError("Session dates cannot be in the past.");
      const duration = unit === "hour" ? schedule.duration : offering.duration_minutes;
      if (!Number.isInteger(duration) || duration < 15 || duration > 720 || (unit === "hour" && duration % 60)) throw new BookingError("Hourly services require whole hours.");
      quantity = unit === "hour" ? duration / 60 : 1;
      startsAt = instant(schedule.date, schedule.time);
      endsAt = new Date(+startsAt + duration * 60000);
      if (new Date(+endsAt + 330 * 60000).toISOString().slice(0,10) !== schedule.date) throw new BookingError("Appointments must finish on the same day.");
    }
    if (startsAt <= now || endsAt <= startsAt) throw new BookingError("Choose a future service time.");
    const petMultiplier = basis === "pet" ? draft.petIds.length : 1;
    const price = cents(offering.price), total = price * quantity * petMultiplier;
    if (!Number.isSafeInteger(total) || total > 9999999999) throw new BookingError("The booking total is too large.");
    return { serviceId:id, name:offering.service_type.name, unit, basis, price:money(price), quantity, petMultiplier, total:money(total), startsAt:startsAt.toISOString(), endsAt:endsAt.toISOString(), overnight:range };
  });
  if (lines.reduce((sum,line) => sum+cents(line.total),0) > 9999999999) throw new BookingError("The booking total is too large.");
  return { lines, total:money(lines.reduce((sum,line) => sum+cents(line.total),0)), fee:"0.00", currency:"LKR" };
}
export function exceedsCapacity(intervals, capacity) {
  const events = intervals.flatMap(({start,end,weight}) => [{at:+new Date(start), delta:weight},{at:+new Date(end),delta:-weight}]).sort((a,b) => a.at-b.at || a.delta-b.delta);
  let active=0;
  for(const event of events) { active+=event.delta; if(active>capacity) return true; }
  return false;
}
