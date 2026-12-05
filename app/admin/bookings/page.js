"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Footprints,
  GraduationCap,
  House,
  PawPrint,
  Scissors,
  Search,
  X,
} from "lucide-react";
import styles from "./page.module.css";

const pageSize = 8;
const tabs = [
  ["all", "All bookings"],
  ["pending", "Pending"],
  ["active", "Active"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
  ["rejected", "Rejected"],
];
const serviceIcons = [
  [/\bboarding\b/i, House],
  [/\bwalking\b/i, Footprints],
  [/\bgrooming\b/i, Scissors],
  [/\btraining\b/i, GraduationCap],
];

function dateParam(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateRangeFor(filter) {
  if (filter === "all") return { from: "", to: "" };

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);

  if (filter === "today") {
    end.setDate(end.getDate() + 1);
  } else if (filter === "week") {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    end.setTime(start.getTime());
    end.setDate(end.getDate() + 7);
  } else if (filter === "month") {
    start.setDate(1);
    end.setTime(start.getTime());
    end.setMonth(end.getMonth() + 1);
  }

  return { from: dateParam(start), to: dateParam(end) };
}

function parseDate(value) {
  if (!value) return null;
  const dateOnly = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function displayDate(value) {
  const date = parseDate(value);
  if (!date) return "Not scheduled";
  return new Intl.DateTimeFormat("en-LK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function displayCompactDateRange(booking) {
  const start = parseDate(booking.startDate);
  if (!start) return "Not scheduled";

  const end = parseDate(booking.endDate);
  const dayMonth = new Intl.DateTimeFormat("en-LK", {
    day: "2-digit",
    month: "short",
  });
  const year = new Intl.DateTimeFormat("en-LK", { year: "numeric" });

  if (!end || start.toDateString() === end.toDateString()) {
    return `${dayMonth.format(start)} ${year.format(start)}`;
  }
  if (start.getFullYear() === end.getFullYear()) {
    return `${dayMonth.format(start)} - ${dayMonth.format(end)} ${year.format(start)}`;
  }
  return `${displayDate(booking.startDate)} - ${displayDate(booking.endDate)}`;
}

function displayDateRange(booking) {
  if (!booking.startDate) return "Not scheduled";
  const start = displayDate(booking.startDate);
  if (!booking.endDate || booking.startDate.slice(0, 10) === booking.endDate.slice(0, 10)) {
    return start;
  }
  return `${start} - ${displayDate(booking.endDate)}`;
}

function titleCase(value) {
  return String(value || "unknown")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function serviceIcon(service) {
  return serviceIcons.find(([pattern]) => pattern.test(service))?.[1] || PawPrint;
}

function formatAmount(value) {
  if (value === null || value === undefined || value === "") return "Not set";
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `Rs. ${amount.toLocaleString("en-LK", { maximumFractionDigits: 2 })}`
    : "Not set";
}

function initials(name) {
  return String(name || "Unassigned")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "?";
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [summary, setSummary] = useState(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [tab, setTab] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [draftSearch, setDraftSearch] = useState("");
  const [search, setSearch] = useState("");
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const detailsTriggerRef = useRef(null);
  const detailsCloseRef = useRef(null);
  const detailsDialogRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let changingOutOfRangePage = false;
    const query = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      status: tab,
      search,
    });
    const range = dateRangeFor(dateFilter);
    if (range.from) {
      query.set("from", range.from);
      query.set("to", range.to);
    }

    fetch(`/api/admin/bookings?${query}`)
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Bookings could not be loaded.");
        if (cancelled) return;
        const nextPageCount = payload.pageCount || 1;
        if (page > nextPageCount) {
          changingOutOfRangePage = true;
          setLoading(true);
          setPage(nextPageCount);
          return;
        }
        setBookings(Array.isArray(payload.bookings) ? payload.bookings : []);
        setSummary(payload.summary || null);
        setTotal(payload.total || 0);
        setPageCount(nextPageCount);
        setError("");
      })
      .catch((cause) => {
        if (!cancelled) setError(cause.message || "Bookings could not be loaded.");
      })
      .finally(() => {
        if (!cancelled && !changingOutOfRangePage) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, tab, dateFilter, search, refreshKey]);

  useEffect(() => {
    if (!details) {
      detailsTriggerRef.current?.focus();
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = window.requestAnimationFrame(() => detailsCloseRef.current?.focus());

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDetails(null);
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = detailsDialogRef.current?.querySelectorAll(
        'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [details]);

  function submitSearch(event) {
    event.preventDefault();
    const nextSearch = draftSearch.trim();
    if (nextSearch === search && page === 1) return;
    setLoading(true);
    setError("");
    setPage(1);
    setSearch(nextSearch);
  }

  function clearFilters() {
    setLoading(true);
    setError("");
    setTab("all");
    setDateFilter("all");
    setDraftSearch("");
    setSearch("");
    setPage(1);
  }

  function countForTab(value) {
    if (!summary) return null;
    if (value === "all") return summary.total;
    if (value === "active") return summary.active;
    return summary.statuses?.[value] || 0;
  }

  const hasFilters = tab !== "all" || dateFilter !== "all" || search !== "";

  return (
    <section className={styles.page} aria-labelledby="bookings-title">
      <header className={styles.pageHeading}>
        <div>
          <h1 id="bookings-title">Bookings</h1>
          <p>Track service requests, schedules, and booking status.</p>
        </div>
        <strong>{summary ? `${summary.total.toLocaleString()} total` : "Loading bookings"}</strong>
      </header>

      <section className={styles.overview} aria-label="Booking overview">
        <article className={styles.statCard}>
          <span className={styles.statIcon}><CalendarDays size={19} aria-hidden="true" /></span>
          <div><span>Total bookings</span><strong>{summary ? summary.total.toLocaleString() : "—"}</strong></div>
        </article>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.pendingTone}`}><Clock3 size={18} aria-hidden="true" /></span>
          <div><span>Awaiting decision</span><strong>{summary ? summary.pending.toLocaleString() : "—"}</strong></div>
        </article>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.activeTone}`}><Activity size={18} aria-hidden="true" /></span>
          <div><span>Active bookings</span><strong>{summary ? summary.active.toLocaleString() : "—"}</strong></div>
        </article>
        <article className={styles.statCard}>
          <span className={`${styles.statIcon} ${styles.completeTone}`}><CheckCircle2 size={18} aria-hidden="true" /></span>
          <div><span>Completed</span><strong>{summary ? summary.completed.toLocaleString() : "—"}</strong></div>
        </article>
      </section>

      <form className={styles.searchToolbar} onSubmit={submitSearch}>
        <label className={styles.searchField}>
          <Search size={17} aria-hidden="true" />
          <input
            aria-label="Search bookings by reference, pet, owner, sitter, or service"
            value={draftSearch}
            onChange={(event) => setDraftSearch(event.target.value)}
            placeholder="Search reference, pet, owner, sitter, or service..."
          />
        </label>
        <button className={styles.searchButton} type="submit">
          <Search size={15} aria-hidden="true" />
          Search
        </button>
        <label className={styles.dateFilter}>
          <CalendarDays size={16} aria-hidden="true" />
          <span>Date range</span>
          <select
            value={dateFilter}
            onChange={(event) => {
              setLoading(true);
              setError("");
              setPage(1);
              setDateFilter(event.target.value);
            }}
            aria-label="Filter bookings by start date"
          >
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="week">This week</option>
            <option value="month">This month</option>
          </select>
        </label>
      </form>

      <div className={styles.toolbar}>
        <div className={styles.tabs} role="group" aria-label="Filter bookings by status">
          {tabs.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              className={tab === value ? styles.activeTab : undefined}
              onClick={() => {
                if (tab === value) return;
                setLoading(true);
                setError("");
                setPage(1);
                setTab(value);
              }}
            >
              {label}
              {countForTab(value) !== null && (
                <span className={styles.tabCount}>{countForTab(value).toLocaleString()}</span>
              )}
            </button>
          ))}
        </div>
        {hasFilters && (
          <button className={styles.clearButton} type="button" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      <article className={styles.tableCard} aria-labelledby="booking-list-title">
        <div className={styles.tableHeading}>
          <div>
            <h2 id="booking-list-title">Booking directory</h2>
            <span>{loading ? "Loading bookings..." : `${total.toLocaleString()} matching bookings`}</span>
          </div>
          <span className={styles.tableHint}>Most recent first</span>
        </div>
        <div className={styles.tableWrap} role="region" aria-label="Bookings" aria-busy={loading}>
          {loading ? (
            <div className={styles.statePanel} role="status">
              <span className={styles.spinner} aria-hidden="true" />
              <strong>Loading bookings</strong>
              <span>Refreshing the booking directory.</span>
            </div>
          ) : error ? (
            <div className={styles.statePanel} role="alert">
              <strong>Bookings could not be loaded</strong>
              <span>{error}</span>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setError("");
                  setRefreshKey((value) => value + 1);
                }}
              >
                Try again
              </button>
            </div>
          ) : bookings.length ? (
            <table>
              <thead>
                <tr>
                  <th scope="col">Booking</th>
                  <th scope="col">Service</th>
                  <th scope="col">Schedule</th>
                  <th scope="col">Status</th>
                  <th scope="col">Total</th>
                  <th scope="col">View details</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => {
                  const CareIcon = serviceIcon(booking.services[0] || "");
                  const statusClass = styles[booking.status] || styles.unknown;

                  return (
                    <tr key={booking.id}>
                      <td data-label="Booking">
                        <div className={styles.bookingIdentity}>
                          <span className={styles.avatar} aria-hidden="true">{initials(booking.owner.name)}</span>
                          <div className={styles.bookingDetails}>
                            <span className={styles.bookingReference}>{booking.reference}</span>
                            <span>{booking.owner.name || "Owner not available"}</span>
                          </div>
                        </div>
                      </td>
                      <td data-label="Service">
                        <span className={styles.serviceDetails}>
                          <span className={styles.serviceIcon} aria-hidden="true">
                            <CareIcon size={16} />
                          </span>
                          <strong>{booking.services.join(", ")}</strong>
                        </span>
                      </td>
                      <td data-label="Schedule">
                        <span className={styles.dateCell}>
                          <CalendarDays size={15} aria-hidden="true" />
                          <span>{displayCompactDateRange(booking)}</span>
                        </span>
                      </td>
                      <td data-label="Status">
                        <span className={`${styles.status} ${statusClass}`}>
                          <i aria-hidden="true" />
                          {titleCase(booking.status)}
                        </span>
                      </td>
                      <td data-label="Total">
                        <strong className={styles.price}>{formatAmount(booking.amount)}</strong>
                      </td>
                      <td data-label="View details" className={styles.detailsCell}>
                        <button
                          className={styles.viewDetailsButton}
                          type="button"
                          aria-label={`View booking ${booking.reference} details`}
                          onClick={(event) => {
                            detailsTriggerRef.current = event.currentTarget;
                            setDetails(booking);
                          }}
                        >
                          <Eye size={14} aria-hidden="true" />
                          View details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className={styles.empty}>
              <CalendarDays size={22} aria-hidden="true" />
              <strong>No bookings found</strong>
              <span>Try changing your search, status, or date range.</span>
              {hasFilters && (
                <button type="button" onClick={clearFilters}>Clear filters</button>
              )}
            </div>
          )}
        </div>

        <footer className={styles.pagination}>
          <span>
            Showing <strong>{total ? (page - 1) * pageSize + 1 : 0}–{Math.min((page - 1) * pageSize + bookings.length, total)}</strong> of{" "}
            <strong>{total.toLocaleString()}</strong> bookings
          </span>
          <div className={styles.pageControls}>
            <button
              type="button"
              disabled={page <= 1 || loading || Boolean(error)}
              aria-label="Previous page"
              onClick={() => {
                setLoading(true);
                setError("");
                setPage((value) => value - 1);
              }}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <span>Page {page} of {pageCount}</span>
            <button
              type="button"
              disabled={page >= pageCount || loading || Boolean(error)}
              aria-label="Next page"
              onClick={() => {
                setLoading(true);
                setError("");
                setPage((value) => value + 1);
              }}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </footer>
      </article>

      {details && (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetails(null);
          }}
        >
          <section
            ref={detailsDialogRef}
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-details-title"
            tabIndex="-1"
          >
            <header className={styles.modalHeader}>
              <span className={styles.modalIcon}><CalendarDays size={19} aria-hidden="true" /></span>
              <div>
                <span>BOOKING DETAILS</span>
                <h2 id="booking-details-title">{details.reference}</h2>
              </div>
              <button
                ref={detailsCloseRef}
                className={styles.modalClose}
                type="button"
                aria-label="Close booking details"
                onClick={() => setDetails(null)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </header>
            <dl className={styles.detailsGrid}>
              <div><dt>Pet</dt><dd>{details.pets.join(", ")}</dd></div>
              <div><dt>Service</dt><dd>{details.services.join(", ")}</dd></div>
              <div><dt>Pet owner</dt><dd>{details.owner.name}<small>{details.owner.email}</small></dd></div>
              <div><dt>Sitter</dt><dd>{details.sitter?.name || "Not assigned"}{details.sitter?.email && <small>{details.sitter.email}</small>}</dd></div>
              <div><dt>Schedule</dt><dd>{displayDateRange(details)}</dd></div>
              <div><dt>Status</dt><dd>{titleCase(details.status)}</dd></div>
              <div><dt>Total</dt><dd>{formatAmount(details.amount)}</dd></div>
              <div><dt>Created</dt><dd>{displayDate(details.createdAt)}</dd></div>
            </dl>
            {details.notes && (
              <div className={styles.notes}>
                <strong>Booking notes</strong>
                <p>{details.notes}</p>
              </div>
            )}
            <div className={styles.modalActions}>
              <button type="button" onClick={() => setDetails(null)}>Close</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
