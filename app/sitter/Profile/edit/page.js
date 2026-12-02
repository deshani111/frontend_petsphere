"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  ShieldCheck,
  LockKeyhole,
  UserRound,
  MapPin,
  Phone,
  Mail,
  Upload,
  AlertCircle,
  Briefcase,
  Bell,
  Sparkles,
} from "lucide-react";
import styles from "./edit.module.css";

const emptyProfile = {
  fullName: "",
  email: "",
  phone: "",
  city: "",
  address: "",
  bio: "",
  professionalTitle: "",
  notificationsEnabled: true,
  profileImage: "",
};

const DEFAULT_BIO =
  "Professional pet sitter with over 8 years of experience. Certified in pet first aid and CPR. I provide a safe, loving environment for animals of all sizes and temperaments. Specializing in long walks, senior pet care, and high-energy dogs.";

const documentTypes = [
  {
    type: "nic_front",
    label: "NIC Front",
    description: "Upload the front side of your national identity card.",
    button: "Upload Front",
  },
  {
    type: "nic_back",
    label: "NIC Back",
    description: "Upload the back side of your national identity card.",
    button: "Upload Back",
  },
  {
    type: "selfie_with_nic",
    label: "Selfie with NIC",
    description: "Upload a clear photo of yourself holding your NIC.",
    button: "Upload Selfie",
  },
];

export default function EditProfilePage() {
  const [data, setData] = useState(emptyProfile);
  const [services, setServices] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState("Not Submitted");
  const [documents, setDocuments] = useState({});
  const [documentFiles, setDocumentFiles] = useState({});
  const [documentErrors, setDocumentErrors] = useState({});
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState("");

  const docInputRefs = useRef({});
  const profileImageInputRef = useRef(null);

  useEffect(() => {
    fetch("/api/sitter/profile", { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) {
          throw new Error(body.error || body.message || "Unable to load your profile.");
        }
        return body;
      })
      .then((d) => {
        if (d.profile) {
          setData({
            fullName: d.profile.fullName || "",
            email: d.profile.email || "",
            phone: d.profile.phone || "",
            city: d.profile.serviceArea || "",
            address: d.profile.address || "",
            bio: d.profile.bio || DEFAULT_BIO,
            professionalTitle: d.profile.professionalTitle || "Pet Sitter",
            notificationsEnabled: d.profile.notificationsEnabled !== false,
            profileImage: d.profile.profileImage || "",
          });
          setProfileImagePreview(d.profile.profileImage || "/register-pet-care.jpg");
          setServices(d.profile.services || []);
          setVerificationStatus(d.profile.verificationStatus || "Not Submitted");
          setDocuments(
            Object.fromEntries(
              (d.profile.documents || []).map((document) => [
                document.type,
                { url: document.url, preview: document.url },
              ])
            )
          );
        }
        setLoaded(true);
      })
      .catch(() => {
        setError("Unable to load your profile.");
        setLoaded(true);
      });
  }, []);

  const change = (key, value) => setData((current) => ({ ...current, [key]: value }));

  function selectDocument(type, file) {
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setDocumentErrors((current) => ({
        ...current,
        [type]: "Please upload a JPG, PNG, or WEBP image.",
      }));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setDocumentErrors((current) => ({
        ...current,
        [type]: "Image must be under 5MB.",
      }));
      return;
    }

    setDocumentErrors((current) => ({ ...current, [type]: "" }));
    setDocumentFiles((current) => ({ ...current, [type]: file }));
    setDocuments((current) => ({
      ...current,
      [type]: { url: current[type]?.url, preview: URL.createObjectURL(file) },
    }));
  }

  function selectProfileImage(file) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please upload a JPG, PNG, or WEBP profile image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Profile image must be under 5MB.");
      return;
    }
    setError("");
    setProfileImageFile(file);
    setProfileImagePreview(URL.createObjectURL(file));
  }

  async function handleSave() {
    const names = data.fullName.trim().split(/\s+/);

    if (names.length < 2) {
      setError("Please enter your first and last name.");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(data.email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (data.phone && !/^[+0-9()\-\s]{8,20}$/.test(data.phone)) {
      setError("Please enter a valid phone number.");
      return;
    }

    const isSubmittingVerification = Object.keys(documentFiles).length > 0;
    const hasAllDocuments = documentTypes.every(
      ({ type }) => documentFiles[type] || documents[type]?.url
    );

    if (isSubmittingVerification && !hasAllDocuments) {
      setError("Please upload NIC Front, NIC Back, and Selfie with NIC before submitting verification.");
      return;
    }

    setSaving(true);
    setError("");

    const form = new FormData();
    form.append("firstName", names.shift());
    form.append("lastName", names.join(" "));
    form.append("email", data.email);
    form.append("phone", data.phone);
    form.append("address", data.address);
    form.append("serviceArea", data.city);
    form.append("bio", data.bio);
    form.append("professionalTitle", data.professionalTitle);
    form.append("notificationsEnabled", String(data.notificationsEnabled));
    if (profileImageFile) form.append("profileImage", profileImageFile);

    documentTypes.forEach(({ type }) => {
      if (documentFiles[type]) form.append(type, documentFiles[type]);
    });

    try {
      const response = await fetch("/api/sitter/profile", {
        method: "PATCH",
        body: form,
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || result.message || "Unable to save your profile.");
        return;
      }
      location.assign("/sitter/Profile");
    } catch {
      setError("Unable to save your profile. Please check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  const isVerified = verificationStatus === "Verified";

  return (
    <div className={styles.page}>
      <div className={styles.content}>
        {/* Header */}
        <header className={styles.headerBar}>
          <div className={styles.headerLeft}>
            <Link
              href="/sitter/Profile"
              className={styles.backBtn}
              title="Return to profile"
              aria-label="Back to profile"
            >
              <ArrowLeft size={16} />
            </Link>
            <div>
              <h1 className={styles.headerTitle}>Edit Sitter Profile</h1>
              <p className={styles.headerSubtitle}>
                Update your public profile, contact details, and credentials.
              </p>
            </div>
          </div>

          <div className={styles.headerRight}>
            <span
              className={`${styles.statusBadge} ${
                isVerified ? styles.statusVerified : styles.statusPending
              }`}
            >
              <span className={styles.statusDot} />
              {isVerified ? "Verified Professional" : verificationStatus}
            </span>
          </div>
        </header>

        {error && (
          <div className={styles.errorBanner} role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Form Body Layout */}
        <div className={styles.formLayout}>
          {/* Main Left Column */}
          <div className={styles.mainColumn}>
            {/* Basic Info & Photo Panel */}
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleWrap}>
                  <div className={styles.panelIcon}>
                    <UserRound size={16} />
                  </div>
                  <div>
                    <h2 className={styles.panelTitle}>Profile Information</h2>
                    <p className={styles.panelSubtitle}>
                      Photo and primary public details visible to pet owners.
                    </p>
                  </div>
                </div>
              </div>

              {/* Photo Upload Area */}
              <div className={styles.avatarSection}>
                <div className={styles.avatarContainer}>
                  <img
                    src={profileImagePreview || "/register-pet-care.jpg"}
                    alt="Current profile picture"
                    className={styles.avatarImage}
                  />
                </div>
                <div className={styles.avatarMeta}>
                  <div className={styles.avatarActions}>
                    <button
                      type="button"
                      className={styles.uploadPhotoBtn}
                      onClick={() => profileImageInputRef.current?.click()}
                    >
                      <Camera size={14} />
                      Change Photo
                    </button>
                  </div>
                  <p className={styles.avatarHint}>
                    JPG, PNG or WebP. Maximum file size 5MB.
                  </p>
                  <input
                    ref={profileImageInputRef}
                    className={styles.hiddenInput}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => selectProfileImage(e.target.files?.[0])}
                  />
                </div>
              </div>

              {/* Input Fields Grid */}
              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>
                    Full Name <span className={styles.requiredAsterisk}>*</span>
                  </label>
                  <input
                    type="text"
                    className={styles.textInput}
                    placeholder="e.g. Jane Doe"
                    value={data.fullName}
                    onChange={(e) => change("fullName", e.target.value)}
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.fieldLabel}>
                    Professional Title <span className={styles.requiredAsterisk}>*</span>
                  </label>
                  <input
                    type="text"
                    className={styles.textInput}
                    placeholder="e.g. Certified Dog Walker & Pet Sitter"
                    value={data.professionalTitle}
                    onChange={(e) => change("professionalTitle", e.target.value)}
                  />
                </div>

                <div className={styles.field}>
                  <label className={styles.fieldLabel}>
                    Email Address <span className={styles.requiredAsterisk}>*</span>
                  </label>
                  <div className={styles.inputWrapper}>
                    <Mail size={14} className={styles.inputIcon} />
                    <input
                      type="email"
                      className={`${styles.textInput} ${styles.hasIcon}`}
                      placeholder="your.email@example.com"
                      value={data.email}
                      onChange={(e) => change("email", e.target.value)}
                    />
                  </div>
                </div>

                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Phone Number</label>
                  <div className={styles.inputWrapper}>
                    <Phone size={14} className={styles.inputIcon} />
                    <input
                      type="tel"
                      className={`${styles.textInput} ${styles.hasIcon}`}
                      placeholder="+94 77 123 4567"
                      value={data.phone}
                      onChange={(e) => change("phone", e.target.value)}
                    />
                  </div>
                </div>

                <div className={styles.field}>
                  <label className={styles.fieldLabel}>City / Service Area</label>
                  <div className={styles.inputWrapper}>
                    <MapPin size={14} className={styles.inputIcon} />
                    <input
                      type="text"
                      className={`${styles.textInput} ${styles.hasIcon}`}
                      placeholder="e.g. Colombo, Kandy, Galle"
                      value={data.city}
                      onChange={(e) => change("city", e.target.value)}
                    />
                  </div>
                </div>

                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Physical Address</label>
                  <input
                    type="text"
                    className={styles.textInput}
                    placeholder="Street address or residential area"
                    value={data.address}
                    onChange={(e) => change("address", e.target.value)}
                  />
                </div>
              </div>
            </section>

            {/* Bio / About Panel */}
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleWrap}>
                  <div className={styles.panelIcon}>
                    <Briefcase size={16} />
                  </div>
                  <div>
                    <h2 className={styles.panelTitle}>About & Experience</h2>
                    <p className={styles.panelSubtitle}>
                      Introduce your background, pet care qualifications, and daily routine.
                    </p>
                  </div>
                </div>
              </div>

              <div className={styles.field}>
                <textarea
                  className={styles.textarea}
                  rows={5}
                  maxLength={2000}
                  placeholder="Share your pet-care experience, training, and what makes your care special..."
                  value={data.bio}
                  onChange={(e) => change("bio", e.target.value)}
                />
                <div className={styles.charCount}>
                  {data.bio.length} / 2000 characters
                </div>
              </div>
            </section>

            {/* Identity Verification Panel */}
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div className={styles.panelTitleWrap}>
                  <div className={styles.panelIcon}>
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <h2 className={styles.panelTitle}>Identity Verification</h2>
                    <p className={styles.panelSubtitle}>
                      Official identification required to maintain your PetSphere verified status.
                    </p>
                  </div>
                </div>
              </div>

              <div className={styles.verificationGrid}>
                {documentTypes.map((doc) => {
                  const currentDoc = documents[doc.type];
                  const hasPreview = Boolean(currentDoc?.preview);
                  const errorMsg = documentErrors[doc.type];

                  return (
                    <div key={doc.type} className={styles.docCard}>
                      <h3 className={styles.docTitle}>{doc.label}</h3>
                      <p className={styles.docDesc}>{doc.description}</p>

                      <input
                        ref={(node) => {
                          docInputRefs.current[doc.type] = node;
                        }}
                        className={styles.hiddenInput}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => selectDocument(doc.type, e.target.files?.[0])}
                      />

                      {hasPreview ? (
                        <div className={styles.previewContainer}>
                          <img
                            src={currentDoc.preview}
                            alt={`${doc.label} preview`}
                            className={styles.previewImg}
                          />
                          <button
                            type="button"
                            className={styles.changePhotoOverlay}
                            onClick={() => docInputRefs.current[doc.type]?.click()}
                          >
                            <Camera size={12} />
                            Change
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className={styles.docUploadBox}
                          onClick={() => docInputRefs.current[doc.type]?.click()}
                        >
                          <Upload size={16} />
                          <span>{doc.button}</span>
                        </button>
                      )}

                      {errorMsg && <p className={styles.docError}>{errorMsg}</p>}
                    </div>
                  );
                })}
              </div>

              <div className={styles.privacyNote}>
                <LockKeyhole size={14} style={{ flexShrink: 0 }} />
                <span>
                  Identification documents are stored securely and only reviewed by authorized administrators.
                </span>
              </div>
            </section>
          </div>

          {/* Right Side Column */}
          <div className={styles.sideColumn}>
            {/* Active Services Card */}
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>Active Services</h2>
                  <p className={styles.panelSubtitle}>
                    Services currently listed on your public profile.
                  </p>
                </div>
              </div>

              {services.length > 0 ? (
                <div className={styles.tagsList}>
                  {services.map((service) => (
                    <span key={service} className={styles.serviceTag}>
                      {service}
                    </span>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: 13, color: "#7a6e70", margin: "6px 0 12px" }}>
                  No services configured yet.
                </p>
              )}

              <div style={{ marginTop: 16 }}>
                <Link href="/sitter/services" className={styles.manageServicesLink}>
                  + Manage Services & Pricing
                </Link>
              </div>
            </section>

            {/* Notification Preferences Card */}
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>Preferences</h2>
                  <p className={styles.panelSubtitle}>
                    Account alerts and communications.
                  </p>
                </div>
              </div>

              <div
                className={styles.preferenceRow}
                onClick={() => change("notificationsEnabled", !data.notificationsEnabled)}
                role="switch"
                aria-checked={data.notificationsEnabled}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    change("notificationsEnabled", !data.notificationsEnabled);
                  }
                }}
              >
                <div className={styles.preferenceInfo}>
                  <span className={styles.preferenceTitle}>Booking Notifications</span>
                  <span className={styles.preferenceDesc}>
                    Receive alerts when clients send new booking requests.
                  </span>
                </div>
                <div
                  className={`${styles.toggleTrack} ${
                    data.notificationsEnabled ? styles.toggleActive : ""
                  }`}
                >
                  <div className={styles.toggleThumb} />
                </div>
              </div>
            </section>

            {/* Save / Cancel Footer Panel */}
            <div className={styles.formFooter}>
              <Link href="/sitter/Profile" className={styles.cancelLink}>
                Cancel
              </Link>
              <button
                type="button"
                className={styles.saveBtn}
                onClick={handleSave}
                disabled={!loaded || saving}
              >
                {saving ? "Saving Changes..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
