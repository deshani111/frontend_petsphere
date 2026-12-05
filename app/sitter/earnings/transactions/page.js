"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  WalletCards,
  Clock,
  CheckCircle,
} from "lucide-react";
import styles from "../earnings.module.css";

const money = (n) =>
  `Rs. ${Number(n || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function TransactionsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    range: "30",
    status: "all",
    page: 1,
  });

  useEffect(() => {
    fetch(`/api/sitter/transactions?${new URLSearchParams(filters)}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [filters]);

  const summary = data?.summary || {};
  const transactions = data?.transactions || [];

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        {/* Header */}
        <header className={styles.head}>
          <div>
            <h1 className={styles.headTitle}>Transaction History</h1>
            <p className={styles.headSubtitle}>
              Verified booking earnings and their payout status.
            </p>
          </div>

          <div className={styles.headActions}>
            <Link
              href="/sitter/earnings"
              className={styles.exportBtn}
            >
              <ArrowLeft size={14} />
              Back to Earnings
            </Link>
          </div>
        </header>

        {/* 3 Metric Cards */}
        <section className={styles.statsGrid} style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          <article className={styles.statCard}>
            <div className={styles.statCardHead}>
              <span className={styles.statLabel}>Total Earnings</span>
              <span className={styles.statIcon}><WalletCards size={17} /></span>
            </div>
            <p className={styles.statValue}>{money(summary.totalEarnings)}</p>
            <p className={styles.statDetail}>All processed revenue</p>
          </article>

          <article className={styles.statCard}>
            <div className={styles.statCardHead}>
              <span className={styles.statLabel}>Pending Payouts</span>
              <span className={styles.statIcon}><Clock size={17} /></span>
            </div>
            <p className={styles.statValue}>{money(summary.pendingPayouts)}</p>
            <p className={styles.statDetail}>Awaiting settlement</p>
          </article>

          <article className={styles.statCard}>
            <div className={styles.statCardHead}>
              <span className={styles.statLabel}>Successful Payouts</span>
              <span className={styles.statIcon}><CheckCircle size={17} /></span>
            </div>
            <p className={styles.statValue}>{money(summary.successfulPayouts)}</p>
            <p className={styles.statDetail}>Transferred to bank</p>
          </article>
        </section>

        {/* Table Panel */}
        <section className={styles.tablePanel}>
          <div className={styles.tablePanelHead}>
            <div>
              <h2 className={styles.panelTitle}>Payment Entries</h2>
              <p className={styles.panelSubtitle}>Filter transactions by date range and status</p>
            </div>
          </div>

          {/* Filter Bar */}
          <div className={styles.filterRow}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "#615355" }}>
                <span>Date range:</span>
                <select
                  style={{
                    height: 32,
                    padding: "0 10px",
                    borderRadius: 8,
                    border: "1px solid #dfd1cf",
                    background: "#ffffff",
                    fontSize: 12,
                    color: "#2a2021",
                    cursor: "pointer",
                  }}
                  value={filters.range}
                  onChange={(e) =>
                    setFilters({ ...filters, range: e.target.value, page: 1 })
                  }
                >
                  <option value="30">Last 30 days</option>
                  <option value="90">Last 90 days</option>
                  <option value="all">All time</option>
                </select>
              </label>

              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "#615355" }}>
                <span>Status:</span>
                <select
                  style={{
                    height: 32,
                    padding: "0 10px",
                    borderRadius: 8,
                    border: "1px solid #dfd1cf",
                    background: "#ffffff",
                    fontSize: 12,
                    color: "#2a2021",
                    cursor: "pointer",
                  }}
                  value={filters.status}
                  onChange={(e) =>
                    setFilters({ ...filters, status: e.target.value, page: 1 })
                  }
                >
                  <option value="all">All statuses</option>
                  <option value="paid">Paid out</option>
                  <option value="pending">Pending</option>
                  <option value="available">Available</option>
                  <option value="on_hold">On hold</option>
                  <option value="reversed">Reversed</option>
                </select>
              </label>
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div style={{ padding: 24 }}>
              <div className={styles.skeleton} style={{ height: 160 }} />
            </div>
          ) : transactions.length > 0 ? (
            <div className={styles.tableContainer}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date & Ref</th>
                    <th>Description</th>
                    <th>Gross</th>
                    <th>Fee</th>
                    <th>Net Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((t) => {
                    const isCompleted = t.status === "paid";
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
                          <div className={styles.dateSub}>
                            {t.reference || `#${t.id}`}
                          </div>
                        </td>

                        <td style={{ fontWeight: 600, color: "#2d2425" }}>
                          {t.description || "Pet care booking payment"}
                        </td>

                        <td style={{ color: "#4f4244", fontWeight: 600 }}>
                          {money(t.amount)}
                        </td>

                        <td style={{ color: "#7a6e70", fontSize: 12 }}>
                          {money(t.fee)}
                        </td>

                        <td className={styles.amountCell}>{money(t.netAmount)}</td>

                        <td>
                          <span
                            className={`${styles.statusBadge} ${
                              isCompleted ? styles.statusCompleted : styles.statusPending
                            }`}
                          >
                            <span className={styles.statusDot} />
                            {t.status === 'paid' ? 'Paid out' : t.status.replaceAll('_', ' ')}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={styles.emptyBlock}>
              <h3>No transactions match these filters</h3>
              <p>Try changing the selected date range or status.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
