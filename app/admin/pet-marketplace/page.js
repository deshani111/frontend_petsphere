"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, CircleX, Clock3, LayoutList, Search, X } from "lucide-react";
import AdminSelect from "../components/admin-select";
import styles from "./page.module.css";

const tabs = [["all", "All listings"], ["approved", "Approved"], ["pending", "Needs review"], ["rejected", "Rejected"]];
const sortOptions = [{ value: "newest", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "title", label: "Title A–Z" }];
const statusLabels = { approved: "Approved", pending: "Needs review", rejected: "Rejected" };
const formatDate = (value) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
const formatPrice = (price) => price ? `Rs. ${Number(price).toLocaleString()}` : "Price on request";
function StatusPill({ status }) { return <span className={`${styles.status} ${styles[status]}`}><i />{statusLabels[status]}</span>; }

export default function AdminPetMarketplacePage() {
  const [tab, setTab] = useState("all"); const [search, setSearch] = useState(""); const [sort, setSort] = useState("newest"); const [ads, setAds] = useState([]); const [modal, setModal] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const loadAds = () => { setLoading(true); setError(""); fetch(`/api/admin/marketplace?status=${tab}`).then((response) => { if (!response.ok) throw new Error("Could not load posted ads."); return response.json(); }).then(setAds).catch((loadError) => setError(loadError.message)).finally(() => setLoading(false)); };
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/marketplace?status=${tab}`).then((response) => { if (!response.ok) throw new Error("Could not load posted ads."); return response.json(); }).then((data) => { if (!cancelled) setAds(data); }).catch((loadError) => { if (!cancelled) setError(loadError.message); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [tab]);
  const visibleAds = useMemo(() => { const query = search.trim().toLowerCase(); const filtered = query ? ads.filter((ad) => `${ad.title} ${ad.seller} ${ad.description}`.toLowerCase().includes(query)) : ads; return [...filtered].sort((a, b) => sort === "oldest" ? new Date(a.createdAt) - new Date(b.createdAt) : sort === "title" ? a.title.localeCompare(b.title) : new Date(b.createdAt) - new Date(a.createdAt)); }, [ads, search, sort]);
  const counts = useMemo(() => ({ total: ads.length, approved: ads.filter((ad) => ad.status === "approved").length, pending: ads.filter((ad) => ad.status === "pending").length, rejected: ads.filter((ad) => ad.status === "rejected").length }), [ads]);
  const activeFilter = search || sort !== "newest";
  return <section className={styles.page}>
    <header className={styles.header}><div><h1>Posted ads</h1><p>A complete view of marketplace activity and listing quality.</p></div></header>
    <section className={styles.overview} aria-label="Advertisement summary"><div className={styles.overviewIntro}><span className={styles.overviewIcon}><LayoutList size={19} /></span><div><strong>{counts.total}</strong><small>Total ads</small></div></div><div className={styles.metric}><span className={styles.metricIcon}><Check size={16} /></span><div><strong>{counts.approved}</strong><small>Approved</small></div></div><div className={styles.metric}><span className={`${styles.metricIcon} ${styles.amberIcon}`}><Clock3 size={16} /></span><div><strong>{counts.pending}</strong><small>Awaiting review</small></div></div><div className={styles.metric}><span className={`${styles.metricIcon} ${styles.redIcon}`}><CircleX size={16} /></span><div><strong>{counts.rejected}</strong><small>Rejected</small></div></div></section>
    <section className={styles.workspace} aria-label="Posted advertisements">
      <div className={styles.controlBar}>
        <label className={styles.searchField}><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a listing, seller, or description" />{search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}><X size={14} /></button>}</label>
        <div className={styles.controlActions}>
          <AdminSelect value={sort} options={sortOptions} onValueChange={setSort} ariaLabel="Sort listings" prefix="Sort by" compact />
          {activeFilter && <button className={styles.resetButton} type="button" onClick={() => { setSearch(""); setSort("newest"); }}>Reset filters</button>}
          <Link href="/admin/marketplace/pending" className={styles.pendingLink}><Clock3 size={15} />Pending Ads{counts.pending > 0 && <b>{counts.pending}</b>}</Link>
        </div>
      </div>
      <div className={styles.tabs} role="tablist" aria-label="Advertisement status">{tabs.map(([value, label]) => <button key={value} type="button" role="tab" aria-selected={tab === value} className={tab === value ? styles.activeTab : undefined} onClick={() => { if (value !== tab) { setLoading(true); setError(""); setTab(value); } }}>{label}{value !== "all" && <span>{counts[value]}</span>}</button>)}</div>
      {loading && <div className={styles.state}><strong>Loading listings…</strong><span>Fetching the latest marketplace activity.</span></div>}
      {error && <div className={styles.state} role="alert"><strong>{error}</strong><button type="button" onClick={loadAds}>Try again</button></div>}
      {!loading && !error && <>
        {visibleAds.length > 0 && <div className={styles.adList}>
          <div className={styles.columnHead}>
            <span>Listing</span><span>Status</span><span>Asking price</span><span>Actions</span>
          </div>
          {visibleAds.map((ad) => <article className={styles.adRow} key={ad.id}>
            <div className={styles.adMain}>
              <span className={styles.imageWrap}><img src={ad.image || "/marketplace-cooper.webp"} alt="" /></span>
              <span className={styles.adCopy}>
                <strong>{ad.title}</strong>
                <small>Listed by <b>{ad.seller}</b> · {formatDate(ad.createdAt)}</small>
              </span>
            </div>
            <div className={styles.statusCell}><span className={styles.mobileLabel}>Status</span><StatusPill status={ad.status} /></div>
            <div className={styles.priceCell}><span className={styles.mobileLabel}>Asking price</span><span className={styles.price}>{formatPrice(ad.price)}</span></div>
            <button className={styles.viewButton} type="button" onClick={() => setModal(ad)} aria-label={`View details for ${ad.title}`}>Details <ChevronRight size={15} /></button>
          </article>)}
        </div>}
        {!visibleAds.length && <div className={styles.empty}><span className={styles.emptyIcon}><Search size={20} /></span><strong>{search ? "No listings match that search" : "No advertisements found"}</strong><span>{search ? "Try another seller or listing title." : "There are no ads in this category yet."}</span>{search && <button type="button" onClick={() => setSearch("")}>Clear search</button>}</div>}
      </>}</section>
    {modal && <div className={styles.modalBackdrop} onClick={() => setModal(null)}><section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="ad-modal-title" onClick={(event) => event.stopPropagation()}><button className={styles.closeButton} type="button" onClick={() => setModal(null)} aria-label="Close details"><X size={18} /></button><img src={modal.image || "/marketplace-cooper.webp"} alt="" /><div className={styles.modalBody}><StatusPill status={modal.status} /><h2 id="ad-modal-title">{modal.title}</h2><p>{modal.description}</p><div className={styles.modalMeta}><span><b>Seller</b>{modal.seller}</span><span><b>Listed on</b>{formatDate(modal.createdAt)}</span><span><b>Asking price</b>{formatPrice(modal.price)}</span></div>{modal.rejectionReason && <div className={styles.reason}><b>Rejection reason</b>{modal.rejectionReason}</div>}<button className={styles.modalClose} type="button" onClick={() => setModal(null)}>Close details</button></div></section></div>}
  </section>;
}
