"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  WalletCards,
  CalendarCheck,
  Clock,
  Download,
  Search,
  Building2,
  PawPrint,
  ChevronRight,
  AlertCircle,
  FileText,
} from "lucide-react";
import styles from "./earnings.module.css";

const money = (n) =>
  `Rs. ${Number(n || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function LoadingSkeleton() {
  return (
    <div className={styles.page}>
      <div className={styles.content}>
        <div style={{ marginBottom: 24 }}>
          <div className={styles.skeleton} style={{ width: 160, height: 28, marginBottom: 8 }} />
          <div className={styles.skeleton} style={{ width: 320, height: 16 }} />
        </div>

        <div className={styles.statsGrid}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={styles.skeleton} style={{ height: 120, borderRadius: 16 }} />
          ))}
        </div>

        <div className={styles.midGrid}>
          <div className={styles.skeleton} style={{ height: 260, borderRadius: 18 }} />
          <div className={styles.skeleton} style={{ height: 260, borderRadius: 18 }} />
        </div>

        <div className={styles.skeleton} style={{ height: 320, borderRadius: 18 }} />
      </div>
    </div>
  );
}

export default function EarningsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [replyBusy, setReplyBusy] = useState(false);

  // Filters
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetch("/api/sitter/earnings")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.message || "Unable to load earnings.");
        setData(d);
      })
      .catch((e) => setError(e.message || "Unable to load earnings data."))
      .finally(() => setLoading(false));
  }, []);

  const summary = data?.summary || {};
  const totalRevenue = summary.totalEarnings || 0;
  const monthRevenue = summary.monthEarnings || 0;
  const pendingPayout = summary.pendingPayout || 0;
  const completedCount =
    summary.completedCount ??
    (data?.transactions?.filter((t) => t.status === "completed").length || 0);

  const monthlyData = data?.monthly || [];
  async function replyToDispute(id) {
    const response = window.prompt('Your response to this complaint');
    if (!response?.trim()) return;
    setReplyBusy(true);
    try {
      const result = await fetch(`/api/sitter/disputes/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ response }) });
      const payload = await result.json();
      if (!result.ok) throw Error(payload.message || 'Could not send response.');
      setData(current => ({ ...current, disputes: current.disputes.map(row => row.dispute_id === id ? { ...row, sitter_response: response, status: 'UNDER_REVIEW' } : row) }));
    } catch (cause) { setError(cause.message); }
    finally { setReplyBusy(false); }
  }
  const maxMonthly = Math.max(...monthlyData.map((x) => x.amount), 1);

  // Filtered transactions
  const filteredTransactions = (() => {
    if (!data?.transactions) return [];

    let list = [...data.transactions];

    if (activeTab === "completed") {
      list = list.filter((t) => t.status === "completed");
    } else if (activeTab === "in_progress") {
      list = list.filter(
        (t) => t.status === "in_progress" || t.paymentStatus === "pending"
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (t) =>
          (t.pet && t.pet.toLowerCase().includes(q)) ||
          (t.owner && t.owner.toLowerCase().includes(q)) ||
          (t.service && t.service.toLowerCase().includes(q))
      );
    }

    return list;
  })();

  // Real CSV Export
  const handleExportCSV = () => {
    if (!data?.transactions || !data.transactions.length) return;

    const headers = [
      "Booking ID",
      "Date",
      "Pet",
      "Owner",
      "Service",
      "Total Amount (LKR)",
      "Booking Status",
      "Payment Status",
    ];

    const rows = data.transactions.map((t) => [
      t.id,
      t.date ? new Date(t.date).toISOString().split("T")[0] : "",
      `"${(t.pet || "").replaceAll('"', '""')}"`,
      `"${(t.owner || "").replaceAll('"', '""')}"`,
      `"${(t.service || "").replaceAll('"', '""')}"`,
      Number(t.total || 0).toFixed(2),
      t.status || "",
      t.paymentStatus || "",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `petsphere-earnings-${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) return <LoadingSkeleton />;

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        {/* Header */}
        <header className={styles.head}>
          <div>
            <h1 className={styles.headTitle}>Earnings</h1>
            <p className={styles.headSubtitle}>
              Review your completed service revenue, payout status, and transaction history.
            </p>
          </div>

          <div className={styles.headActions}>
            <button
              type="button"
              className={styles.exportBtn}
              onClick={handleExportCSV}
              disabled={!data?.transactions?.length}
            >
              <Download size={14} aria-hidden="true" />
              Export Statement (CSV)
            </button>
          </div>
        </header>

        {error && (
          <div className={styles.errorBanner} role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* 4 Stat Cards */}
        <section className={styles.statsGrid} aria-label="Earnings metrics">
          <article className={styles.statCard}>
            <div className={styles.statCardHead}>
              <span className={styles.statLabel}>Sitter earnings</span>
              <span className={styles.statIcon}><WalletCards size={17} /></span>
            </div>
            <p className={styles.statValue}>{money(totalRevenue)}</p>
            <p className={styles.statDetail}>All-time completed earnings</p>
          </article>

          <article className={styles.statCard}>
            <div className={styles.statCardHead}>
              <span className={styles.statLabel}>This Month</span>
              <span className={styles.statIcon}><CalendarCheck size={17} /></span>
            </div>
            <p className={styles.statValue}>{money(monthRevenue)}</p>
            <p className={styles.statDetail}>Current calendar month</p>
          </article>

          <article className={styles.statCard}>
            <div className={styles.statCardHead}>
              <span className={styles.statLabel}>Awaiting payout</span>
              <span className={styles.statIcon}><Clock size={17} /></span>
            </div>
            <p className={styles.statValue}>{money(pendingPayout)}</p>
            <p className={styles.statDetail}>Pending plus available earnings</p>
          </article>

          <article className={styles.statCard}>
            <div className={styles.statCardHead}>
              <span className={styles.statLabel}>Completed Bookings</span>
              <span className={styles.statIcon}><FileText size={17} /></span>
            </div>
            <p className={styles.statValue}>{completedCount}</p>
            <p className={styles.statDetail}>Successfully finished bookings</p>
          </article>
        </section>

        <section className={styles.tablePanel} aria-label="Earnings balances" style={{ padding: 20, marginBottom: 18 }}>
          <h2>Balance by status</h2>
          <p>Pending {money(summary.pending)} · Available {money(summary.available)} · On hold {money(summary.onHold)} · Paid out {money(summary.paidOut)}</p>
        </section>
        <section className={styles.tablePanel} aria-label="Payout history" style={{ padding: 20, marginBottom: 18 }}>
          <h2>Bank payout history</h2>
          {data?.payouts?.length ? data.payouts.map(row => <p key={row.payout_id}>Booking earning #{row.earning_id} · {money(row.amount)} · {row.status} · {row.bank_reference || 'Reference pending'}</p>) : <p>No bank transfers recorded yet.</p>}
        </section>
        <section className={styles.tablePanel} aria-label="Disputes" style={{ padding: 20, marginBottom: 18 }}>
          <h2>Service complaints</h2>
          {data?.disputes?.length ? data.disputes.map(row => <div key={row.dispute_id}><p>Booking #{row.booking_id} · {row.reason} · {row.status}</p><p>{row.description}</p>{row.sitter_response ? <p>Your response: {row.sitter_response}</p> : ['OPEN', 'UNDER_REVIEW'].includes(row.status) && <button disabled={replyBusy} onClick={() => replyToDispute(row.dispute_id)}>Respond</button>}</div>) : <p>No service complaints.</p>}
        </section>
        {/* 2-Column Section: Monthly Overview & Payout Details */}
        <section className={styles.midGrid}>
          {/* Monthly Bar Chart */}
          <div className={styles.panel}>
            <div className={styles.panelHead}>
              <div>
                <h2 className={styles.panelTitle}>Monthly Earnings</h2>
                <p className={styles.panelSubtitle}>Recorded sitter earnings over the last 6 months</p>
              </div>
            </div>

            {monthlyData.length > 0 ? (
              <>
                <div
                  className={styles.chartContainer}
                  role="img"
                  aria-label="Monthly earnings chart"
                >
                  {monthlyData.map((m) => {
                    const percent = Math.max(5, Math.round((m.amount / maxMonthly) * 100));
                    return (
                      <div key={m.label} className={styles.chartBarWrapper}>
                        {m.amount > 0 && (
                          <span className={styles.chartBarAmount}>
                            {m.amount >= 1000 ? `${(m.amount / 1000).toFixed(1)}k` : m.amount}
                          </span>
                        )}
                        <div
                          className={styles.chartBar}
                          style={{ height: `${percent}%` }}
                          title={`${m.label}: ${money(m.amount)}`}
                        />
                        <span className={styles.chartBarLabel}>{m.label}</span>
                      </div>
                    );
                  })}
                </div>
                <div className={styles.chartSummaryFoot}>
                  <span>Amounts in Sri Lankan Rupees (LKR)</span>
                  <span>Highest month: {money(maxMonthly)}</span>
                </div>
              </>
            ) : (
              <div className={styles.emptyBlock}>
                <p>No monthly revenue records available yet.</p>
              </div>
            )}
          </div>

          {/* Payout Details */}
          <div className={styles.panel}>
            <div className={styles.payoutBox}>
              <div className={styles.panelHead}>
                <div>
                  <h2 className={styles.panelTitle}>Payout Information</h2>
                  <p className={styles.panelSubtitle}>Manual bank transfers recorded by PetSphere</p>
                </div>
              </div>

              <div className={styles.payoutAmountRow}>
                <p className={styles.payoutAmountLabel}>Current Pending Balance</p>
                <p className={styles.payoutAmountNumber}>{money(pendingPayout)}</p>
              </div>

              <div className={styles.payoutMetaList}>
                <div className={styles.payoutMetaItem}>
                  <span className={styles.payoutMetaLabel}>Payout Schedule</span>
                  <span className={styles.payoutMetaVal}>After completion and dispute review</span>
                </div>
                <div className={styles.payoutMetaItem}>
                  <span className={styles.payoutMetaLabel}>Minimum Threshold</span>
                  <span className={styles.payoutMetaVal}>No minimum configured</span>
                </div>
                <div className={styles.payoutMetaItem}>
                  <span className={styles.payoutMetaLabel}>Platform Fee</span>
                  <span className={styles.payoutMetaVal}>Recorded per payment</span>
                </div>
              </div>

              <div className={styles.payoutAccountCard}>
                <Building2 size={18} className={styles.payoutAccountIcon} />
                <div className={styles.payoutAccountInfo}>
                  <p className={styles.payoutAccountTitle}>Manual payout history</p>
                  <p className={styles.payoutAccountDesc}>{data?.payouts?.length ? `${data.payouts.length} payout record(s); ${money(summary.paidOut)} transferred` : 'No bank transfers recorded yet'}</p>
                </div>
                <Link href="/sitter/Profile/edit" className={styles.accountSettingsLink}>
                  Edit
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Transactions Table Panel */}
        <section className={styles.tablePanel}>
          <div className={styles.tablePanelHead}>
            <div>
              <h2 className={styles.panelTitle}>Booking Transactions</h2>
              <p className={styles.panelSubtitle}>
                {filteredTransactions.length} {filteredTransactions.length === 1 ? "record" : "records"} found
              </p>
            </div>
            <Link
              href="/sitter/earnings/transactions"
              className={styles.viewLink}
            >
              View Full History <ChevronRight size={14} />
            </Link>
          </div>

          {/* Filter Bar */}
          <div className={styles.filterRow}>
            <div className={styles.segmentedControl}>
              <button
                type="button"
                className={`${styles.segmentBtn} ${activeTab === "all" ? styles.active : ""}`}
                onClick={() => setActiveTab("all")}
              >
                All ({data?.transactions?.length || 0})
              </button>
              <button
                type="button"
                className={`${styles.segmentBtn} ${activeTab === "completed" ? styles.active : ""}`}
                onClick={() => setActiveTab("completed")}
              >
                Completed ({completedCount})
              </button>
              <button
                type="button"
                className={`${styles.segmentBtn} ${activeTab === "in_progress" ? styles.active : ""}`}
                onClick={() => setActiveTab("in_progress")}
              >
                In Progress ({(data?.transactions?.length || 0) - completedCount})
              </button>
            </div>

            <div className={styles.searchWrap}>
              <Search size={14} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search pet, owner, service..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Desktop Table View */}
          {filteredTransactions.length > 0 ? (
            <>
              <div className={styles.tableContainer}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Pet & Owner</th>
                      <th>Service</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.map((t) => {
                      const isCompleted = t.status === "completed";
                      return (
                        <tr key={t.id}>
                          <td className={styles.dateCell}>
                            {t.date
                              ? new Intl.DateTimeFormat("en-LK", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                }).format(new Date(t.date))
                              : "—"}
                            <div className={styles.dateSub}>Ref #{t.id}</div>
                          </td>

                          <td>
                            <div className={styles.petCell}>
                              <span className={styles.petIcon}>
                                <PawPrint size={15} />
                              </span>
                              <div>
                                <div className={styles.petTitle}>{t.pet || "Pet"}</div>
                                <div className={styles.ownerSubtitle}>Owner: {t.owner || "Client"}</div>
                              </div>
                            </div>
                          </td>

                          <td>
                            <span className={styles.serviceTag}>{t.service || "Pet care"}</span>
                          </td>

                          <td className={styles.amountCell}>{money(t.total)}</td>

                          <td>
                            <span
                              className={`${styles.statusBadge} ${
                                isCompleted ? styles.statusCompleted : styles.statusPending
                              }`}
                            >
                              <span className={styles.statusDot} />
                              {isCompleted ? "Completed" : "In Progress"}
                            </span>
                          </td>

                          <td style={{ textAlign: "right" }}>
                            <Link
                              href={`/sitter/bookings/${t.id}`}
                              className={styles.viewLink}
                            >
                              View Booking
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile View */}
              <div className={styles.mobileList}>
                {filteredTransactions.map((t) => (
                  <div key={t.id} className={styles.mobileCard}>
                    <div className={styles.mobileCardTop}>
                      <div>
                        <strong>{t.pet}</strong>
                        <div style={{ fontSize: 11, color: "#7a6e70" }}>Owner: {t.owner}</div>
                      </div>
                      <span
                        className={`${styles.statusBadge} ${
                          t.status === "completed" ? styles.statusCompleted : styles.statusPending
                        }`}
                      >
                        {t.status === "completed" ? "Completed" : "In Progress"}
                      </span>
                    </div>

                    <div className={styles.mobileCardMid}>
                      <span>{t.service}</span>
                      <span>
                        {t.date
                          ? new Intl.DateTimeFormat("en-LK", {
                              month: "short",
                              day: "numeric",
                            }).format(new Date(t.date))
                          : "—"}
                      </span>
                    </div>

                    <div className={styles.mobileCardBot}>
                      <strong>{money(t.total)}</strong>
                      <Link
                        href={`/sitter/bookings/${t.id}`}
                        className={styles.viewLink}
                      >
                        View Details
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className={styles.emptyBlock}>
              <h3>No transactions found</h3>
              <p>
                {searchQuery
                  ? `No bookings match "${searchQuery}".`
                  : "Completed bookings will appear here once care sessions conclude."}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
