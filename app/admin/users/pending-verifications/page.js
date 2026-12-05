"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CircleDot,
  Clock3,
  Eye,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import styles from "./page.module.css";

const formatDate = (date) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));

const documentLabel = (type) =>
  type
    .split("_")
    .map((word) => word.toUpperCase() === "NIC" ? "NIC" : word[0].toUpperCase() + word.slice(1))
    .join(" ");

export default function PendingVerificationsPage() {
  const [applications, setApplications] = useState([]);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const dialogCloseRef = useRef(null);
  const returnFocusRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadApplications() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/admin/users/pending-verifications", {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Verification queue could not be loaded.");
        setApplications(data.records);
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          setError(loadError.message || "Verification queue could not be loaded.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadApplications();
    return () => controller.abort();
  }, []);

  const records = useMemo(
    () =>
      applications
        .filter((item) =>
          !search || `${item.name} ${item.email} ${item.id}`.toLowerCase().includes(search.toLowerCase()),
        )
        .filter((item) => status === "all" || item.status === status)
        .sort((a, b) =>
          sort === "name"
            ? a.name.localeCompare(b.name)
            : sort === "oldest"
              ? new Date(a.applied) - new Date(b.applied)
              : new Date(b.applied) - new Date(a.applied),
        ),
    [applications, search, status, sort],
  );
  const pending = applications.filter((item) => item.status === "pending").length;
  const inReview = applications.filter((item) => item.status === "in_review").length;
  const stats = [
    { label: "Pending", value: pending, Icon: Clock3, tone: "pendingTone" },
    { label: "In review", value: inReview, Icon: CircleDot, tone: "reviewTone" },
    { label: "Showing", value: records.length, Icon: Check, tone: "showingTone" },
  ];

  useEffect(() => {
    if (!modal) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogCloseRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setModal(null);
      } else if (event.key === "Tab") {
        event.preventDefault();
        dialogCloseRef.current?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus();
    };
  }, [modal]);

  const openModal = (record) => {
    returnFocusRef.current = document.activeElement;
    setError("");
    setSuccess("");
    setModal(record);
  };

  const approve = async (record) => {
    setApprovingId(record.id);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(
        `/api/admin/users/pending-verifications/${record.kind}/${record.applicantId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "approve" }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Verification could not be approved.");
      setApplications((current) => current.filter((item) => item.id !== record.id));
      setSuccess(`${record.name}: ${data.message}`);
      setModal(null);
    } catch (approvalError) {
      setError(approvalError.message || "Verification could not be approved.");
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <section className={styles.page} aria-labelledby="verification-title">
      <Link className={styles.backLink} href="/admin/users">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to users
      </Link>

      <header className={styles.hero}>
        <div className={styles.heroContent}>
          <div className={styles.eyebrow}>
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Trust &amp; Safety</span>
          </div>
          <h1 id="verification-title">Verification queue</h1>
          <p>Review submitted owner and sitter identity documents.</p>
        </div>
        <div className={styles.queueBadge} aria-label={`${applications.length} applications in queue`}>
          <span>{applications.length}</span>
          <span>in the queue</span>
        </div>
      </header>

      <div className={styles.overview} aria-label="Verification overview">
        {stats.map(({ label, value, Icon, tone }) => (
          <div className={styles.statCard} key={label}>
            <span className={`${styles.statIcon} ${styles[tone]}`}>
              <Icon size={18} aria-hidden="true" />
            </span>
            <div>
              <p>{label}</p>
              <strong>{value}</strong>
            </div>
          </div>
        ))}
      </div>

      {error && <p className={styles.feedbackError} role="alert">{error}</p>}
      {success && <p className={styles.feedbackSuccess} role="status">{success}</p>}

      <form
        className={styles.toolbar}
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(draft.trim());
        }}
      >
        <label className={styles.search}>
          <Search size={18} aria-hidden="true" />
          <span className={styles.visuallyHidden}>Search applicant name or email</span>
          <input
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Search applicants by name or email"
          />
        </label>
        <button className={styles.searchButton} type="submit">Search</button>
        <label className={styles.filterLabel}>
          <span>Status</span>
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="in_review">In review</option>
          </select>
        </label>
        <label className={styles.filterLabel}>
          <span>Sort by</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name</option>
          </select>
        </label>
      </form>

      <article className={styles.tableCard} aria-labelledby="applications-title">
        <div className={styles.cardHeading}>
          <div>
            <h2 id="applications-title">Applications</h2>
            <span>{records.length} {records.length === 1 ? "application" : "applications"}</span>
          </div>
          <span className={styles.sortHint}>
            {sort === "name"
              ? "Sorted by applicant name"
              : sort === "oldest"
                ? "Oldest submissions first"
                : "Newest submissions first"}
          </span>
        </div>
        <div className={styles.tableWrap} role="region" aria-label="Verification applications">
          <table>
            <thead>
              <tr>
                <th scope="col">Applicant</th>
                <th className={styles.submittedColumn} scope="col">Submitted</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th className={styles.actionsHeading} scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => (
                <tr key={record.id}>
                  <td>
                    <div className={styles.person}>
                      <span className={styles.avatar} aria-hidden="true">
                        {record.name.split(" ").map((word) => word[0]).join("")}
                      </span>
                      <div className={styles.personDetails}>
                        <strong>{record.name}</strong>
                        <small>{record.email}</small>
                      </div>
                    </div>
                  </td>
                  <td className={styles.submittedColumn}>{formatDate(record.applied)}</td>
                  <td>{record.kind === "sitter" ? "Pet sitter" : "Pet owner"}</td>
                  <td>
                    <span className={`${styles.status} ${record.status === "in_review" ? styles.inReview : styles.pendingStatus}`}>
                      <span aria-hidden="true" />
                      {record.status === "in_review" ? "In review" : "Pending"}
                    </span>
                  </td>
                  <td className={styles.actionsCell}>
                    <div className={styles.actions}>
                      <button
                        className={styles.reviewButton}
                        type="button"
                        onClick={() => openModal(record)}
                      >
                        <Eye size={16} aria-hidden="true" />
                        Review documents
                      </button>
                      <button
                        className={styles.approve}
                        type="button"
                        disabled={approvingId === record.id}
                        aria-label={`Approve verification for ${record.name}`}
                        onClick={() => approve(record)}
                      >
                        <Check size={17} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <div className={styles.empty}><strong>Loading verification applications…</strong></div>}
          {!loading && !records.length && (
            <div className={styles.empty}>
              <Search size={22} aria-hidden="true" />
              <strong>No applications found</strong>
              <span>{applications.length ? "Try changing your search or status filter." : "Submitted verification documents will appear here."}</span>
            </div>
          )}
        </div>
        <footer className={styles.pagination}>
          Showing <strong>{records.length}</strong> of <strong>{applications.length}</strong> applications
        </footer>
      </article>

      {modal && (
        <div className={styles.modalBackdrop} onClick={() => setModal(null)}>
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="verification-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeading}>
              <div>
                <h2 id="verification-dialog-title">Review {modal.name}&apos;s documents</h2>
                <p>{modal.kind === "sitter" ? "Pet sitter" : "Pet owner"} · Submitted {formatDate(modal.applied)}</p>
              </div>
              <button
                ref={dialogCloseRef}
                className={styles.closeModal}
                type="button"
                aria-label="Close document review"
                onClick={() => setModal(null)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            {error && <p className={styles.feedbackError} role="alert">{error}</p>}
            <div className={styles.documentGrid}>
              {modal.documents.map((document) => (
                <figure className={styles.documentCard} key={document.id}>
                  <figcaption>
                    <strong>{documentLabel(document.type)}</strong>
                    <span>Uploaded {formatDate(document.submittedAt)}</span>
                  </figcaption>
                  <a href={document.url} target="_blank" rel="noreferrer">
                    <Image
                      src={document.url}
                      alt={`${documentLabel(document.type)} verification document for ${modal.name}`}
                      width={640}
                      height={420}
                      unoptimized
                    />
                  </a>
                </figure>
              ))}
            </div>
            <div className={styles.modalActions}>
              <button className={styles.cancelButton} type="button" onClick={() => setModal(null)}>
                Close
              </button>
              <button
                className={styles.confirmApprove}
                type="button"
                disabled={approvingId === modal.id}
                onClick={() => approve(modal)}
              >
                <Check size={17} aria-hidden="true" />
                {approvingId === modal.id ? "Approving…" : "Approve verification"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
