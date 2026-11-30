"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Home, Footprints, Scissors, Dumbbell, X, Plus, Minus, Calendar, AlertCircle } from "lucide-react";
import styles from "./availability.module.css";
import { AsyncState } from "../../../../components/shared/async-state";
import { ModalDialog } from "../../../../components/shared/modal-dialog";

export default function ManageAvailabilityPage() {
  const [selectedService, setSelectedService] = useState("Boarding");
  const [availableDays, setAvailableDays] = useState({
    Mon: true,
    Tue: true,
    Wed: false,
    Thu: true,
    Fri: true,
    Sat: true,
    Sun: true
  });
  const [maxDogs, setMaxDogs] = useState(1);
  const [appointmentCapacity,setAppointmentCapacity]=useState(1);
  const [hours,setHours]=useState({});
  const [blockedDates, setBlockedDates] = useState([]);
  const [newBlockedDate, setNewBlockedDate] = useState("");
  const [newBlockedReason, setNewBlockedReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const load = () => { setLoading(true); setError(""); fetch("/api/sitter/availability").then(async (r) => { const data = await r.json(); if (!r.ok) throw new Error(data.message || "Unable to load availability."); return data; }).then((data) => { setMaxDogs(data.boardingCapacity??1);setAppointmentCapacity(data.appointmentCapacity??1);setBlockedDates((data.blockedDates??[]).map(item=>({date:item.unavailable_date.slice(0,10),reason:item.reason??""})));setHours(Object.fromEntries((data.days??[]).map(day=>[day.weekday,{start:day.start_time,end:day.end_time}]))); if (data.days) { const keys = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; const next = {}; keys.forEach((key, weekday) => { next[key] = data.days.find((day) => day.weekday === weekday)?.is_available ?? true; }); setAvailableDays(next); } }).catch((reason) => setError(reason.message || "Unable to load availability.")).finally(() => setLoading(false)); };
  useEffect(() => { const timer = window.setTimeout(load, 0); return () => window.clearTimeout(timer); }, []);
  const saveAvailability = async () => { setSaving(true); setMessage(""); setError(""); try { const keys = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]; const response = await fetch("/api/sitter/availability", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ boardingCapacity:maxDogs,appointmentCapacity,blockedDates,days: keys.map((key, weekday) => ({ weekday, isAvailable: availableDays[key], startTime: hours[weekday]?.start??"09:00", endTime: hours[weekday]?.end??"17:00" })) }) }); const data = await response.json(); if (!response.ok) throw new Error(data.message || "Unable to save availability."); setMessage(data.message); } catch (reason) { setError(reason.message || "Unable to save availability."); } finally { setSaving(false); } };

  const services = [
    { name: "Boarding", icon: <Home size={18} /> },
    { name: "Dog Walking", icon: <Footprints size={18} /> },
    { name: "Grooming", icon: <Scissors size={18} /> },
    { name: "Training", icon: <Dumbbell size={18} /> }
  ];

  const toggleDay = (day) => {
    setAvailableDays(prev => ({ ...prev, [day]: !prev[day] }));
  };

  const addBlockedDate = () => {
    if (newBlockedDate && newBlockedReason) {
      setBlockedDates([...blockedDates, { date: newBlockedDate, reason: newBlockedReason }]);
      setNewBlockedDate("");
      setNewBlockedReason("");
      setDialogOpen(false);
    }
  };

  const removeBlockedDate = (index) => {
    setBlockedDates(blockedDates.filter((_, i) => i !== index));
  };

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <div className={styles.topbar}>
          <Link href="/sitter/services" className={styles.back}>
            <ArrowLeft size={15} />
          </Link>
          <h1>Manage Availability</h1>
        </div>

        <p className={styles.subtitle}>Set your available days and blocked dates. This schedule applies to all services.</p>

        <div className={styles.serviceTabs}>
          {services.map((service) => (
            <button
              key={service.name}
              className={`${styles.tab} ${selectedService === service.name ? styles.active : ""}`}
              onClick={() => setSelectedService(service.name)}
            >
              <span className={styles.tabIcon}>{service.icon}</span>
              <span className={styles.tabLabel}>{service.name}</span>
            </button>
          ))}
        </div>

        <div className={styles.serviceDropdown}>
          <label>SERVICE</label>
          <select value={selectedService} onChange={(e) => setSelectedService(e.target.value)}>
            {services.map((service) => (
              <option key={service.name} value={service.name}>
                {service.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? <AsyncState status="loading" title="Loading availability" message="Getting your current weekly schedule…" /> : error ? <AsyncState status="error" title="Availability could not load" message={error} onRetry={load} /> : <div className={styles.sections}>
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2>1. Set Available Days</h2>
              <p>Select the days when you are available. Appointment times use your saved working hours.</p>
            </div>

            <div className={styles.dayGrid}>
              {Object.entries(availableDays).map(([day, isAvailable]) => (
                <button type="button"
                  key={day}
                  className={`${styles.dayBtn} ${isAvailable ? styles.selected : ""}`}
                  onClick={() => toggleDay(day)}
                  aria-pressed={isAvailable}
                >
                  <span className={styles.dayIndicator} aria-hidden="true">{isAvailable ? "✓" : ""}</span>
                  <span>{day}</span>
                </button>
              ))}
            </div>

            <div className="mt-3 grid gap-2">{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((day,index)=><label key={day} className="flex items-center gap-2 text-xs">{day}<input aria-label={day+" opening time"} type="time" value={hours[index]?.start??"09:00"} onChange={e=>setHours({...hours,[index]:{start:e.target.value,end:hours[index]?.end??"17:00"}})}/><input aria-label={day+" closing time"} type="time" value={hours[index]?.end??"17:00"} onChange={e=>setHours({...hours,[index]:{start:hours[index]?.start??"09:00",end:e.target.value}})}/></label>)}</div>
            <div className={styles.info}>
              <AlertCircle size={13} />
              <span>Boarding drop-off, pick-up and appointments must be within your working hours.</span>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2>2. Maximum Dogs Per Day</h2>
              <p>Set how many dogs you can board per day.</p>
            </div>

            <div className={styles.maxDogsControl}>
              <button
                className={styles.minusBtn}
                onClick={() => setMaxDogs(Math.max(1, maxDogs - 1))}
              >
                <Minus size={14} />
              </button>
              <span className={styles.maxDogsValue}>{maxDogs}</span>
              <button
                className={styles.plusBtn}
                onClick={() => setMaxDogs(Math.min(50,maxDogs + 1))}
              >
                <Plus size={14} />
              </button>
              <p className={styles.hint}>Boarding capacity counts all selected pets.</p>
              <label className="text-sm">Concurrent appointments <input className="ml-2 w-16 rounded border p-1" type="number" min="1" max="50" value={appointmentCapacity} onChange={e=>setAppointmentCapacity(Number(e.target.value))}/></label>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <h2>3. Block Unavailable Dates (Optional)</h2>
              <p>Add dates you are unavailable (vacations, personal events, etc.).</p>
            </div>

            <button type="button" className={styles.addBlockedDateBtn} onClick={() => setDialogOpen(true)}>
              <Plus size={13} /> Add Blocked Date
            </button>

            <div className={styles.blockedDatesList}>
              {blockedDates.map((item, idx) => (
                <div key={idx} className={styles.blockedDateItem}>
                  <div className={styles.dateInfo}>
                    <Calendar size={13} />
                    <div>
                      <p className={styles.dateText}>{item.date}</p>
                      <p className={styles.reasonText}>{item.reason}</p>
                    </div>
                  </div>
                  <button
                    className={styles.removeBtn}
                    onClick={() => removeBlockedDate(idx)}
                    title="Remove blocked date"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>

            <p className={styles.blockedInfo}>
              Blocked dates will not be shown to customers.
            </p>
          </section>
        </div>}

        {!loading && !error && <div className={styles.footer}>
          <div className={styles.warning}>
            <AlertCircle size={13} />
            <span>Changes you make will reflect on your service page immediately.</span>
          </div>
          <button className={styles.saveBtn} onClick={saveAvailability} disabled={saving}>
            💾 Save Availability
          </button>
        </div>}
        {message ? <p className={styles.success} role="status">{message}</p> : null}
      </div>
      <ModalDialog open={dialogOpen} title="Block a date" onClose={() => setDialogOpen(false)}>
        <form className={styles.blockedDateForm} onSubmit={(event) => { event.preventDefault(); addBlockedDate(); }}>
          <label htmlFor="blocked-date">Date<input id="blocked-date" type="date" value={newBlockedDate} min={new Date().toISOString().slice(0, 10)} onChange={(event) => setNewBlockedDate(event.target.value)} required /></label>
          <label htmlFor="blocked-reason">Reason<input id="blocked-reason" value={newBlockedReason} maxLength="120" onChange={(event) => setNewBlockedReason(event.target.value)} required /></label>
          <div><button type="button" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit">Block date</button></div>
        </form>
      </ModalDialog>
    </div>
  );
}
