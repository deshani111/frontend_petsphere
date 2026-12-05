"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle,
  Clock,
  Edit3,
  FileCheck,
  LockKeyhole,
  Mail,
  MapPin,
  PawPrint,
  Phone,
  ShieldCheck,
  Star,
  UserRound,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import styles from "./profile.module.css";
import { ModalDialog } from "../../../components/shared/modal-dialog";
import { SkeletonPage } from "../../../components/shared/skeleton";
import { PetAcceptanceSettings } from "../../../components/bookings/pet-acceptance-settings";

const fallbackProfile = {
  fullName: "Your profile",
  professionalTitle: "Pet Sitter",
  email: "",
  phone: "",
  serviceArea: "",
  address: "",
  bio: "",
  notificationsEnabled: true,
  isVerified: false,
  verificationStatus: "Loading",
  experienceYears: 0,
  avgRating: 0,
  earningTotal: 0,
  services: [],
  documents: [],
  stats: {
    serviceCount: 0,
    documentCount: 0,
    verificationCompletion: 0,
    profileCompleteness: 0,
  },
};

const money = (value) =>
  `Rs. ${Number(value || 0).toLocaleString("en-LK", { minimumFractionDigits: 2 })}`;

export default function SitterProfilePage() {
  const [profile, setProfile] = useState(fallbackProfile);
  const [loading, setLoading] = useState(true);
  const [savingPreference, setSavingPreference] = useState(false);
  const [error, setError] = useState("");
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;

    fetch("/api/sitter/profile", { signal: controller.signal, cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error || body.message || "Unable to load your profile.");
        }
        return body.profile || body.data || body;
      })
      .then((result) => {
        if (mounted && result) {
          setProfile({ ...fallbackProfile, ...result });
        }
      })
      .catch((err) => {
        if (mounted && err.name !== "AbortError") {
          setError(err.message || "Unable to load your profile.");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      controller.abort();
    };
  }, [reloadKey]);

  function retryProfile() {
    setLoading(true);
    setError("");
    setReloadKey((key) => key + 1);
  }

  async function toggleNotifications() {
    if (savingPreference) return;

    const nextValue = !profile.notificationsEnabled;
    setSavingPreference(true);
    setError("");
    setProfile((current) => ({ ...current, notificationsEnabled: nextValue }));

    try {
      const response = await fetch("/api/sitter/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationsEnabled: nextValue }),
      });
      const body = await response.json();

      if (!response.ok) {
        throw new Error(body.error || body.message || "Unable to update preferences.");
      }

      if (body.profile || body.data) {
        setProfile({ ...fallbackProfile, ...(body.profile || body.data) });
      }
    } catch (err) {
      setProfile((current) => ({ ...current, notificationsEnabled: !nextValue }));
      setError(err.message || "Unable to update preferences.");
    } finally {
      setSavingPreference(false);
    }
  }

  if (loading) return <SkeletonPage variant="profile" />;

  const completion = Math.max(0, Math.min(100, profile.stats?.profileCompleteness ?? 0));
  const isVerified = profile.isVerified || profile.verificationStatus === "Verified";

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        {/* Topbar Navigation */}
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <Link
              href="/sitter"
              className={styles.backBtn}
              aria-label="Back to dashboard"
              title="Back to dashboard"
            >
              <ArrowLeft size={16} />
            </Link>
            <h1 className={styles.topbarTitle}>Sitter Profile</h1>
          </div>

          <Link href="/sitter/Profile/edit" className={styles.editBtn}>
            <Edit3 size={14} />
            Edit Profile
          </Link>
        </header>

        {error && (
          <div className={styles.errorBanner} role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button
              type="button"
              onClick={retryProfile}
              style={{
                marginLeft: "auto",
                background: "transparent",
                border: "none",
                color: "inherit",
                fontWeight: 700,
                textDecoration: "underline",
                cursor: "pointer",
              }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Hero Card */}
        <section className={styles.heroCard}>
          <div className={styles.heroContent}>
            <div className={styles.avatarWrapper}>
              {profile.profileImage ? (
                <img
                  src={profile.profileImage}
                  alt={profile.fullName}
                  className={styles.avatarImg}
                />
              ) : (
                <span className={styles.avatarFallback}>
                  {initials(profile.fullName)}
                </span>
              )}
            </div>

            <div className={styles.heroDetails}>
              <div className={styles.heroNameRow}>
                <h2 className={styles.heroName}>{profile.fullName}</h2>
                <span
                  className={`${styles.statusBadge} ${
                    isVerified ? styles.statusVerified : styles.statusPending
                  }`}
                >
                  <span className={styles.statusDot} />
                  {isVerified ? "Verified Professional" : profile.verificationStatus || "Pending Verification"}
                </span>
              </div>

              <p className={styles.heroTitle}>
                {profile.professionalTitle || "Pet Care Professional"}
              </p>

              <div className={styles.metaRow}>
                <span className={styles.metaItem}>
                  <MapPin size={14} className={styles.metaIcon} />
                  {profile.serviceArea || "No service area set"}
                </span>
                <span className={styles.metaItem}>
                  <Phone size={14} className={styles.metaIcon} />
                  {profile.phone || "No phone number set"}
                </span>
                <span className={styles.metaItem}>
                  <Mail size={14} className={styles.metaIcon} />
                  {profile.email || "No email set"}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* KPI Metrics */}
        <section className={styles.statsGrid} aria-label="Profile metrics">
          <article className={styles.statCard}>
            <div className={styles.statIconBox}>
              <PawPrint size={18} />
            </div>
            <div className={styles.statTextBox}>
              <span className={styles.statLabel}>Active Services</span>
              <strong className={styles.statValue}>
                {profile.stats?.serviceCount ?? (profile.services?.length || 0)}
              </strong>
            </div>
          </article>

          <article className={styles.statCard}>
            <div className={styles.statIconBox}>
              <Clock size={18} />
            </div>
            <div className={styles.statTextBox}>
              <span className={styles.statLabel}>Experience</span>
              <strong className={styles.statValue}>
                {profile.experienceYears ? `${profile.experienceYears}+ Years` : "Experienced"}
              </strong>
            </div>
          </article>

          <article className={styles.statCard}>
            <div className={styles.statIconBox}>
              <Star size={18} />
            </div>
            <div className={styles.statTextBox}>
              <span className={styles.statLabel}>Client Rating</span>
              <strong className={styles.statValue}>
                {Number(profile.avgRating || 0).toFixed(1)} ★
              </strong>
            </div>
          </article>

          <article className={styles.statCard}>
            <div className={styles.statIconBox}>
              <CalendarCheck size={18} />
            </div>
            <div className={styles.statTextBox}>
              <span className={styles.statLabel}>Total Earnings</span>
              <strong className={styles.statValue}>
                {money(profile.earningTotal)}
              </strong>
            </div>
          </article>
        </section>

        {/* 2-Column Main Layout */}
        <div className={styles.mainLayout}>
          {/* Left Column */}
          <div className={styles.leftCol}>
            {/* About / Bio Panel */}
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <div className={styles.panelTitleWrap}>
                  <div className={styles.panelIcon}>
                    <UserRound size={16} />
                  </div>
                  <div>
                    <h3 className={styles.panelTitle}>About & Bio</h3>
                    <p className={styles.panelSubtitle}>Your introduction visible to pet parents</p>
                  </div>
                </div>
                <Link href="/sitter/Profile/edit" className={styles.panelLink}>
                  Edit
                </Link>
              </div>

              <p className={styles.bioText}>
                {profile.bio || "Add a bio describing your experience, routine, and care approach so pet owners get to know you."}
              </p>
            </section>

            {/* Active Services Panel */}
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <div className={styles.panelTitleWrap}>
                  <div className={styles.panelIcon}>
                    <PawPrint size={16} />
                  </div>
                  <div>
                    <h3 className={styles.panelTitle}>Services Offered</h3>
                    <p className={styles.panelSubtitle}>Types of pet care you currently provide</p>
                  </div>
                </div>
                <Link href="/sitter/services" className={styles.panelLink}>
                  Manage Services <ExternalLink size={12} />
                </Link>
              </div>

              {(profile.services || []).length > 0 ? (
                <div className={styles.tagsContainer}>
                  {profile.services.map((service) => (
                    <span key={service} className={styles.serviceTag}>
                      {service}
                    </span>
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: 13, color: "#7a6e70" }}>
                  No services listed yet. Visit Manage Services to configure offerings.
                </p>
              )}
            </section>

            {/* Contact & Location Details */}
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <div className={styles.panelTitleWrap}>
                  <div className={styles.panelIcon}>
                    <MapPin size={16} />
                  </div>
                  <div>
                    <h3 className={styles.panelTitle}>Contact & Location</h3>
                    <p className={styles.panelSubtitle}>Address and reachability details</p>
                  </div>
                </div>
                <Link href="/sitter/Profile/edit" className={styles.panelLink}>
                  Edit
                </Link>
              </div>

              <div className={styles.detailsGrid}>
                <div className={styles.detailItem}>
                  <p className={styles.detailLabel}>Phone Number</p>
                  <p className={styles.detailValue}>{profile.phone || "Not set"}</p>
                </div>

                <div className={styles.detailItem}>
                  <p className={styles.detailLabel}>Email Address</p>
                  <p className={styles.detailValue}>{profile.email || "Not set"}</p>
                </div>

                <div className={styles.detailItem}>
                  <p className={styles.detailLabel}>City / Service Area</p>
                  <p className={styles.detailValue}>{profile.serviceArea || "Not set"}</p>
                </div>

                <div className={styles.detailItem}>
                  <p className={styles.detailLabel}>Physical Address</p>
                  <p className={styles.detailValue}>{profile.address || "Not set"}</p>
                </div>
              </div>
            </section>

            {/* Identity Verification Documents */}
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <div className={styles.panelTitleWrap}>
                  <div className={styles.panelIcon}>
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <h3 className={styles.panelTitle}>Identity Verification Documents</h3>
                    <p className={styles.panelSubtitle}>Credentials uploaded for PetSphere sitter accreditation</p>
                  </div>
                </div>
                <Link href="/sitter/Profile/edit" className={styles.panelLink}>
                  Upload Documents
                </Link>
              </div>

              <div className={styles.documentsGrid}>
                {["nic_front", "nic_back", "selfie_with_nic"].map((docType) => {
                  const doc = (profile.documents || []).find((d) => d.type === docType);
                  const hasUrl = Boolean(doc?.url);

                  return (
                    <button
                      key={docType}
                      type="button"
                      className={styles.docItem}
                      onClick={() => doc && setSelectedDocument(doc)}
                      disabled={!hasUrl}
                    >
                      <div className={styles.docThumbWrap}>
                        {hasUrl ? (
                          <img
                            src={doc.url}
                            alt={`${labelFromType(docType)} thumbnail`}
                            className={styles.docThumb}
                          />
                        ) : (
                          <div className={styles.docEmptyThumb}>
                            <FileCheck size={18} />
                            <span>Pending Upload</span>
                          </div>
                        )}
                      </div>
                      <div className={styles.docMeta}>
                        <p className={styles.docTitle}>{labelFromType(docType)}</p>
                        <p className={styles.docDate}>
                          {hasUrl
                            ? doc.submittedAt
                              ? new Date(doc.submittedAt).toLocaleDateString("en-LK")
                              : "Uploaded"
                            : "Not provided"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column */}
          <div className={styles.rightCol}>
            {/* Profile Completeness Card */}
            <section className={styles.panel}>
              <div className={styles.healthHeader}>
                <span className={styles.healthTitle}>Profile Completeness</span>
                <span className={styles.healthPercent}>{completion}%</span>
              </div>

              <div className={styles.progressBarTrack} aria-hidden="true">
                <div
                  className={styles.progressBarFill}
                  style={{ width: `${completion}%` }}
                />
              </div>

              <div className={styles.checklist}>
                <div className={styles.checkItem}>
                  <CheckCircle
                    size={15}
                    className={
                      profile.profileImage ? styles.checkIconDone : styles.checkIconPending
                    }
                  />
                  <span>Profile Photo</span>
                </div>
                <div className={styles.checkItem}>
                  <CheckCircle
                    size={15}
                    className={profile.bio ? styles.checkIconDone : styles.checkIconPending}
                  />
                  <span>Bio & Care Style</span>
                </div>
                <div className={styles.checkItem}>
                  <CheckCircle
                    size={15}
                    className={
                      profile.phone && profile.serviceArea
                        ? styles.checkIconDone
                        : styles.checkIconPending
                    }
                  />
                  <span>Contact & Area</span>
                </div>
                <div className={styles.checkItem}>
                  <CheckCircle
                    size={15}
                    className={
                      (profile.documents || []).length >= 3
                        ? styles.checkIconDone
                        : styles.checkIconPending
                    }
                  />
                  <span>Verification Documents</span>
                </div>
                <div className={styles.checkItem}>
                  <CheckCircle
                    size={15}
                    className={
                      (profile.services || []).length > 0
                        ? styles.checkIconDone
                        : styles.checkIconPending
                    }
                  />
                  <span>Active Services Configured</span>
                </div>
              </div>
            </section>

            {/* Notifications Preferences */}
            <section className={styles.panel}>
              <div className={styles.panelHead}>
                <h3 className={styles.panelTitle}>Preferences</h3>
              </div>

              <div
                className={styles.toggleCard}
                onClick={toggleNotifications}
                role="switch"
                aria-checked={profile.notificationsEnabled}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleNotifications();
                  }
                }}
              >
                <div className={styles.toggleInfo}>
                  <span className={styles.toggleTitle}>Booking Alerts</span>
                  <span className={styles.toggleDesc}>
                    {profile.notificationsEnabled
                      ? "Notifications enabled for bookings"
                      : "Notifications muted"}
                  </span>
                </div>
                <div
                  className={`${styles.toggleTrack} ${
                    profile.notificationsEnabled ? styles.toggleActive : ""
                  }`}
                >
                  <div className={styles.toggleThumb} />
                </div>
              </div>
            </section>

            {/* Trust & Safety Note */}
            <div className={styles.trustNote}>
              <LockKeyhole size={16} className={styles.trustIcon} />
              <div>
                <strong>Secure Credential Storage</strong>
                <p style={{ margin: "4px 0 0" }}>
                  Your identity documents and private contact records are encrypted and only accessible to authorized PetSphere administrators.
                </p>
              </div>
            </div>
          </div>
        </div>
        <PetAcceptanceSettings />
      </div>

      {/* Modal Dialog for Document Inspection */}
      <ModalDialog
        open={Boolean(selectedDocument)}
        title={selectedDocument ? labelFromType(selectedDocument.type) : "Document Preview"}
        onClose={() => setSelectedDocument(null)}
      >
        {selectedDocument && (
          <div>
            <p style={{ margin: "0 0 12px", fontSize: 13, color: "#6a5d5f" }}>
              {selectedDocument.submittedAt
                ? `Submitted on ${new Date(selectedDocument.submittedAt).toLocaleDateString("en-LK", { dateStyle: "long" })}`
                : "Submitted verification document"}
            </p>
            <div className={styles.modalPreview}>
              {selectedDocument.url ? (
                <img
                  src={selectedDocument.url}
                  alt={`${labelFromType(selectedDocument.type)} full view`}
                />
              ) : (
                <p>No preview available.</p>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "PS";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function labelFromType(type) {
  if (type === "nic_front") return "NIC Front";
  if (type === "nic_back") return "NIC Back";
  if (type === "selfie_with_nic") return "Selfie with NIC";
  return type || "Document";
}
