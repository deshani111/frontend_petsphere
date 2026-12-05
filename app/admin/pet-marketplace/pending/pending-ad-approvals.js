"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, ChevronRight, PawPrint, Search, X, XCircle } from "lucide-react";
import AdminSelect from "../../components/admin-select";
import styles from "./pending-ad-approvals.module.css";

const sortOptions = [
  { value: "oldest", label: "Oldest first" },
  { value: "newest", label: "Newest first" },
  { value: "title", label: "Pet name A–Z" },
];

const formatDate = (value) => new Date(value).toLocaleDateString(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const formatPrice = (price) => price ? `Rs. ${Number(price).toLocaleString()}` : "Contact seller";

function PendingAdRow({ ad, onDetails, onAction, processing }) {
  return (
    <article className={styles.adRow}>
      <div className={styles.adMain}>
        <span className={styles.imageWrap}>
          <img src={ad.image || "/marketplace-cooper.webp"} alt="" />
        </span>
        <span className={styles.adCopy}>
          <strong>{ad.petName || ad.title}</strong>
          <small><PawPrint size={13} aria-hidden="true" />{ad.petType || "Pet listing"}{ad.breed ? ` · ${ad.breed}` : ""}</small>
        </span>
      </div>
      <div className={styles.sellerCell}>
        <span className={styles.mobileLabel}>Seller</span>
        <span className={styles.sellerName}>{ad.seller}</span>
        <small>{ad.sellerRole === "pet_sitter" ? "Pet sitter" : "Pet owner"}</small>
      </div>
      <div className={styles.dateCell}>
        <span className={styles.mobileLabel}>Submitted</span>
        <span>{formatDate(ad.createdAt)}</span>
      </div>
      <div className={styles.priceCell}>
        <span className={styles.mobileLabel}>Asking price</span>
        <span className={styles.price}>{formatPrice(ad.price)}</span>
      </div>
      <div className={styles.actions}>
        <button className={styles.detailsButton} type="button" onClick={() => onDetails(ad)} aria-label={`View details for ${ad.petName || ad.title}`}>
          Details <ChevronRight size={14} aria-hidden="true" />
        </button>
        <button className={styles.approveButton} type="button" disabled={processing} onClick={() => onAction("approve", ad)} aria-label={`Approve ${ad.petName || ad.title}`}>
          <Check size={14} aria-hidden="true" /><span>Approve</span>
        </button>
        <button className={styles.rejectButton} type="button" disabled={processing} onClick={() => onAction("reject", ad)} aria-label={`Reject ${ad.petName || ad.title}`}>
          <XCircle size={14} aria-hidden="true" /><span>Reject</span>
        </button>
      </div>
    </article>
  );
}

export default function PendingAdApprovals() {
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("oldest");
  const [dialog, setDialog] = useState(null);
  const [details, setDetails] = useState(null);
  const [reason, setReason] = useState("");
  const [processing, setProcessing] = useState(false);
  const [notice, setNotice] = useState("");

  const load = () => {
    setLoading(true);
    setError("");
    fetch("/api/admin/ads?status=pending")
      .then((response) => {
        if (!response.ok) throw new Error("Pending ads could not be loaded.");
        return response.json();
      })
      .then(setAds)
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/ads?status=pending")
      .then((response) => {
        if (!response.ok) throw new Error("Pending ads could not be loaded.");
        return response.json();
      })
      .then((data) => { if (!cancelled) setAds(data); })
      .catch((loadError) => { if (!cancelled) setError(loadError.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const visibleAds = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = query
      ? ads.filter((ad) => `${ad.petName} ${ad.title} ${ad.seller} ${ad.breed} ${ad.description}`.toLowerCase().includes(query))
      : ads;
    return [...filtered].sort((a, b) => (
      sort === "newest"
        ? new Date(b.createdAt) - new Date(a.createdAt)
        : sort === "title"
          ? (a.petName || a.title).localeCompare(b.petName || b.title)
          : new Date(a.createdAt) - new Date(b.createdAt)
    ));
  }, [ads, search, sort]);

  const closeDialog = () => {
    if (processing) return;
    setDialog(null);
    setReason("");
  };

  const confirm = async () => {
    if (!dialog || (dialog.type === "reject" && !reason.trim())) return;
    setProcessing(true);
    try {
      const response = await fetch(`/api/admin/ads/${dialog.ad.id}/${dialog.type}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: dialog.type === "reject" ? JSON.stringify({ reason: reason.trim() }) : undefined,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not update this ad.");
      setAds((current) => current.filter((ad) => ad.id !== dialog.ad.id));
      setNotice({ message: payload.message, isError: false });
      setDialog(null);
      setReason("");
    } catch (actionError) {
      setNotice({ message: actionError.message || "Could not update this ad.", isError: true });
    } finally {
      setProcessing(false);
    }
  };

  const filtersActive = Boolean(search) || sort !== "oldest";

  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <Link className={styles.backLink} href="/admin/pet-marketplace" aria-label="Back to posted ads" title="Back to posted ads">
            <ArrowLeft size={17} aria-hidden="true" />
          </Link>
          <div className={styles.headerCopy}>
            <h1>Pending ad approvals</h1>
            <p>Review new pet listings before they appear in the marketplace.</p>
          </div>
        </div>
      </header>

      {notice && <div className={`${styles.notice} ${notice.isError ? styles.noticeError : ""}`} role={notice.isError ? "alert" : "status"}>{notice.message}<button type="button" onClick={() => setNotice("")} aria-label="Dismiss notification"><X size={15} /></button></div>}

      <section className={styles.workspace} aria-label="Pending advertisements">
        <div className={styles.controlBar}>
          <label className={styles.searchField}>
            <Search size={17} aria-hidden="true" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a pet, seller, or breed" />
            {search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}><X size={14} /></button>}
          </label>
          <div className={styles.controlActions}>
            <AdminSelect value={sort} options={sortOptions} onValueChange={setSort} ariaLabel="Sort pending ads" prefix="Sort by" compact />
            {filtersActive && <button className={styles.resetButton} type="button" onClick={() => { setSearch(""); setSort("oldest"); }}>Reset filters</button>}
          </div>
        </div>

        {loading && <div className={styles.state}><strong>Loading pending ads…</strong><span>Fetching the latest submissions.</span></div>}
        {!loading && error && <div className={styles.state} role="alert"><strong>{error}</strong><button type="button" onClick={load}>Try again</button></div>}
        {!loading && !error && visibleAds.length > 0 && (
          <div className={styles.adList}>
            <div className={styles.columnHead}>
              <span>Listing</span><span>Seller</span><span>Submitted</span><span>Asking price</span><span>Actions</span>
            </div>
            {visibleAds.map((ad) => (
              <PendingAdRow
                key={ad.id}
                ad={ad}
                processing={processing}
                onDetails={setDetails}
                onAction={(type, item) => { setReason(""); setDialog({ type, ad: item }); }}
              />
            ))}
          </div>
        )}
        {!loading && !error && !visibleAds.length && (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}><Search size={20} aria-hidden="true" /></span>
            <strong>{search ? "No pending ads match that search" : "No ads are waiting for approval"}</strong>
            <span>{search ? "Try another pet name, seller, or breed." : "New submissions will show up here."}</span>
            {search && <button type="button" onClick={() => setSearch("")}>Clear search</button>}
          </div>
        )}
      </section>

      {details && (
        <div className={styles.modalBackdrop} onClick={() => setDetails(null)}>
          <section className={styles.detailsModal} role="dialog" aria-modal="true" aria-labelledby="pending-details-title" onClick={(event) => event.stopPropagation()}>
            <button className={styles.closeButton} type="button" onClick={() => setDetails(null)} aria-label="Close ad details"><X size={18} /></button>
            <img className={styles.detailsImage} src={details.image || "/marketplace-cooper.webp"} alt="" />
            <div className={styles.detailsBody}>
              <span className={styles.pendingPill}><i />Awaiting review</span>
              <h2 id="pending-details-title">{details.petName || details.title}</h2>
              <p>{details.description || "No description was provided for this listing."}</p>
              <div className={styles.detailsMeta}>
                <span><b>Pet type</b>{details.petType || "Not specified"}</span>
                <span><b>Breed</b>{details.breed || "Not specified"}</span>
                <span><b>Age</b>{details.age || "Not specified"}</span>
                <span><b>Gender</b>{details.gender || "Not specified"}</span>
                <span><b>Seller</b>{details.seller}</span>
                <span><b>Submitted</b>{formatDate(details.createdAt)}</span>
                <span><b>Asking price</b>{formatPrice(details.price)}</span>
              </div>
              <div className={styles.detailActions}>
                <button className={styles.approveButton} type="button" disabled={processing} onClick={() => { setDetails(null); setDialog({ type: "approve", ad: details }); }}>
                  <Check size={14} aria-hidden="true" />Approve ad
                </button>
                <button className={styles.rejectButton} type="button" disabled={processing} onClick={() => { setDetails(null); setReason(""); setDialog({ type: "reject", ad: details }); }}>
                  <XCircle size={14} aria-hidden="true" />Reject ad
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {dialog && (
        <div className={styles.modalBackdrop} onClick={closeDialog}>
          <section className={styles.confirmDialog} role="dialog" aria-modal="true" aria-labelledby="approval-dialog-title" onClick={(event) => event.stopPropagation()}>
            <h2 id="approval-dialog-title">{dialog.type === "approve" ? "Approve this ad?" : "Reject this ad?"}</h2>
            <p>{dialog.type === "approve" ? "This will publish the listing to the marketplace." : "Add a reason to explain why this listing is being rejected."}</p>
            {dialog.type === "reject" && <textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Rejection reason" maxLength={1000} required />}
            <div className={styles.dialogActions}>
              <button type="button" disabled={processing} onClick={closeDialog}>Cancel</button>
              <button className={dialog.type === "approve" ? styles.confirmApprove : styles.confirmReject} type="button" disabled={processing || (dialog.type === "reject" && !reason.trim())} onClick={confirm}>
                {processing ? "Updating…" : dialog.type === "approve" ? "Approve ad" : "Reject ad"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
