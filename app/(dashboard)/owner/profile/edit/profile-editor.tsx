"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BadgeCheck,
  Check,
  ChevronRight,
  CircleHelp,
  FileCheck2,
  Heart,
  Mail,
  PawPrint,
  Phone,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";

const cardClass = "rounded-xl border border-[#EEDFE1] bg-white shadow-[0_2px_8px_rgba(76,35,40,0.035)]";
const inputClass = "mt-1 h-9 w-full min-w-0 rounded-lg border border-[#E9E5E7] bg-[#F7F6F7] px-3 text-[11px] text-[#252630] outline-none transition placeholder:text-[#98939A] focus:border-[#C47A80] focus:bg-white focus:ring-2 focus:ring-[#A63842]/10";
const labelClass = "block text-[9px] font-medium text-[#6F6E78]";

type EditableProfile = {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  emergencyContact: string;
  bio: string;
  bookingUpdatesEnabled: boolean;
  caregiverMessagesEnabled: boolean;
  newsletterEnabled: boolean;
};

type VerificationDocumentType = "nic_front" | "nic_back" | "selfie_with_nic";
type VerificationStatus = "not_submitted" | "pending" | "approved" | "rejected";

type VerificationDocument = { type: VerificationDocumentType; previewUrl: string };

type OwnerProfileEditorProps = {
  initialProfile: EditableProfile & {
    email: string;
    memberSince: string;
    emailVerified: boolean;
    identityVerification: {
      status: VerificationStatus;
      rejectionReason: string | null;
      submittedAt: string | null;
      documents: VerificationDocument[];
    };
    pets: Array<{
      id: string;
      name: string;
      species: string | null;
      breed: string | null;
      age: number | null;
      photo: string | null;
    }>;
  };
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "PO";
}

function SectionHeading({ icon: Icon, title, detail, action, className = "mb-4" }: {
  icon: typeof UserRound;
  title: string;
  detail?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`${className} flex items-start justify-between gap-3`}>
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#FFF1F2] text-[#A63842]"><Icon size={14} /></span>
        <div>
          <h2 className="text-[13px] font-semibold text-[#252630]">{title}</h2>
          {detail && <p className="mt-0.5 text-[10px] leading-relaxed text-[#85828B]">{detail}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function Field({ label, name, value, onChange, type = "text", maxLength, required = false, autoComplete, className = "", compact = false }: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  maxLength: number;
  required?: boolean;
  autoComplete?: string;
  className?: string;
  compact?: boolean;
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={labelClass}>{label}</span>
      <input
        id={name}
        className={`${inputClass} ${compact ? "!h-8" : ""}`}
        type={type}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        required={required}
        autoComplete={autoComplete ?? "off"}
      />
    </label>
  );
}

function PreferenceSwitch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={`relative h-[18px] w-9 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A63842] ${checked ? "bg-[#A63842]" : "bg-[#DEDADD]"}`}>
      <span className={`absolute left-[2px] top-[2px] size-[14px] rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-[18px]" : ""}`} />
    </button>
  );
}

function verificationLabel(status: VerificationStatus) {
  return {
    not_submitted: "Not Submitted",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
  }[status];
}

const verificationDocuments: Array<{ type: VerificationDocumentType; label: string }> = [
  { type: "nic_front", label: "NIC Front" },
  { type: "nic_back", label: "NIC Back" },
  { type: "selfie_with_nic", label: "Selfie Holding NIC" },
];

export default function OwnerProfileEditor({ initialProfile }: OwnerProfileEditorProps) {
  const router = useRouter();
  const [values, setValues] = useState<EditableProfile>(() => ({
    fullName: initialProfile.fullName,
    phone: initialProfile.phone,
    city: initialProfile.city,
    address: initialProfile.address,
    emergencyContact: initialProfile.emergencyContact,
    bio: initialProfile.bio,
    bookingUpdatesEnabled: initialProfile.bookingUpdatesEnabled,
    caregiverMessagesEnabled: initialProfile.caregiverMessagesEnabled,
    newsletterEnabled: initialProfile.newsletterEnabled,
  }));
  const [savedValues, setSavedValues] = useState<EditableProfile>(values);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [identityVerification, setIdentityVerification] = useState(initialProfile.identityVerification);
  const [documentBusy, setDocumentBusy] = useState<VerificationDocumentType | "submit" | "">("");
  const [verificationError, setVerificationError] = useState("");
  const [verificationSuccess, setVerificationSuccess] = useState("");
  const isDirty = JSON.stringify(values) !== JSON.stringify(savedValues);

  useEffect(() => {
    if (!isDirty) return;
    const confirmNavigation = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const confirmInternalNavigation = (event: globalThis.MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const destination = new URL(anchor.href, window.location.href);
      if (destination.href === window.location.href) return;
      if (!window.confirm("You have unsaved changes. Leave this page and discard them?")) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("beforeunload", confirmNavigation);
    document.addEventListener("click", confirmInternalNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", confirmNavigation);
      document.removeEventListener("click", confirmInternalNavigation, true);
    };
  }, [isDirty]);

  function setField<K extends keyof EditableProfile>(key: K, value: EditableProfile[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setError("");
    setSuccess("");
  }

  function cancelChanges() {
    if (isDirty && !window.confirm("Discard your unsaved profile changes?")) return;
    router.push("/owner/profile");
  }

  function validate() {
    if (!values.fullName.trim()) return "Please enter your full name.";
    if (values.fullName.trim().length > 200) return "Full name must be 200 characters or fewer.";
    if (values.phone && !/^[+0-9()\-\s]{7,20}$/.test(values.phone.trim())) return "Enter a valid phone number.";
    if (values.city.length > 100) return "City / Region must be 100 characters or fewer.";
    if (values.address.length > 255) return "Residential address must be 255 characters or fewer.";
    if (values.emergencyContact.length > 50) return "Emergency contact must be 50 characters or fewer.";
    if (values.bio.length > 1000) return "About me must be 1,000 characters or fewer.";
    return "";
  }

  async function saveChanges(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!isDirty) return;

    setIsSaving(true);
    try {
      const response = await fetch("/api/owner/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.profile) {
        throw new Error(payload?.message || "Unable to save your profile right now.");
      }

      const saved: EditableProfile = {
        fullName: payload.profile.fullName,
        phone: payload.profile.phone,
        city: payload.profile.city,
        address: payload.profile.address,
        emergencyContact: payload.profile.emergencyContact,
        bio: payload.profile.bio,
        bookingUpdatesEnabled: payload.profile.preferences.bookingUpdatesEnabled,
        caregiverMessagesEnabled: payload.profile.preferences.caregiverMessagesEnabled,
        newsletterEnabled: payload.profile.preferences.newsletterEnabled,
      };
      setSavedValues(saved);
      setValues(saved);
      setSuccess("Your profile has been saved.");
      await new Promise((resolve) => window.setTimeout(resolve, 800));
      router.push("/owner/profile");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save your profile right now.");
    } finally {
      setIsSaving(false);
    }
  }

  async function uploadVerificationDocument(type: VerificationDocumentType, file: File | null) {
    if (!file) return;
    setVerificationError("");
    setVerificationSuccess("");
    setDocumentBusy(type);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const response = await fetch(`/api/owner/profile/verification/documents/${type}`, { method: "PUT", body: formData });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.verification) {
        throw new Error(payload?.message || "Unable to upload this document.");
      }
      setIdentityVerification(payload.verification);
      setVerificationSuccess("Document saved securely. Submit all three documents when ready.");
    } catch (uploadError) {
      setVerificationError(uploadError instanceof Error ? uploadError.message : "Unable to upload this document.");
    } finally {
      setDocumentBusy("");
    }
  }

  async function removeVerificationDocument(type: VerificationDocumentType) {
    setVerificationError("");
    setVerificationSuccess("");
    setDocumentBusy(type);
    try {
      const response = await fetch(`/api/owner/profile/verification/documents/${type}`, { method: "DELETE" });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.verification) {
        throw new Error(payload?.message || "Unable to remove this document.");
      }
      setIdentityVerification(payload.verification);
      setVerificationSuccess("Document removed.");
    } catch (removeError) {
      setVerificationError(removeError instanceof Error ? removeError.message : "Unable to remove this document.");
    } finally {
      setDocumentBusy("");
    }
  }

  async function submitVerification() {
    setVerificationError("");
    setVerificationSuccess("");
    setDocumentBusy("submit");
    try {
      const response = await fetch("/api/owner/profile/verification", { method: "POST" });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.verification) {
        throw new Error(payload?.message || "Unable to submit your documents.");
      }
      setIdentityVerification(payload.verification);
      setVerificationSuccess("Your documents were submitted for admin review.");
      router.refresh();
    } catch (submitError) {
      setVerificationError(submitError instanceof Error ? submitError.message : "Unable to submit your documents.");
    } finally {
      setDocumentBusy("");
    }
  }

  return (
    <main className="min-h-[calc(100vh-60px)] w-full bg-[#fff8f7] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5">
          <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-2 text-xs text-[#947e80]">
            <Link href="/owner/profile" className="hover:text-[#a63c42]">My Profile</Link>
            <span aria-hidden="true">›</span>
            <span className="text-[#544244]">Edit Profile</span>
          </nav>
          <h1 className="text-xl font-bold tracking-tight text-[#252630] sm:text-2xl">Edit Profile</h1>
        </div>

        <section className={`${cardClass} mb-4 p-3 sm:p-4`} aria-label="Profile summary">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-[#EEDFE1] bg-[#FFF1F2] text-base font-bold text-[#A63842] sm:size-16">
                {initials(values.fullName)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-[13px] font-bold text-[#252630]">{values.fullName || "Pet Owner"}</h2>
                  <span className="rounded-full bg-[#F3F1F3] px-2 py-0.5 text-[8px] font-semibold text-[#6F6E78]">Pet Owner</span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[8px] font-semibold ${initialProfile.emailVerified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    {initialProfile.emailVerified ? <BadgeCheck size={10} /> : <CircleHelp size={10} />}
                    {initialProfile.emailVerified ? "Email verified" : "Email not verified"}
                  </span>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] text-[#6F6E78]">
                  <span className="inline-flex min-w-0 items-center gap-1"><Mail size={10} />{initialProfile.email || "Not provided"}</span>
                  <span className="inline-flex items-center gap-1"><Phone size={10} />{values.phone || "Not provided"}</span>
                </p>
                <p className="mt-1 text-[8px] text-[#8A8790]">Member since {initialProfile.memberSince}</p>
                <p className="mt-1 text-[8px] text-[#8A8790]">Profile photo: Not available</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 md:min-w-[248px]">
              <div className="rounded-lg bg-[#F7F6F7] px-3 py-2.5 text-center">
                <p className="text-lg font-bold leading-none text-[#A63842]">{initialProfile.pets.length}</p>
                <p className="mt-1 text-[8px] font-medium uppercase tracking-wide text-[#77747D]">Registered pets</p>
              </div>
              <div className="rounded-lg bg-[#F7F6F7] px-3 py-2.5 text-center">
                <p className="text-[11px] font-bold leading-5 text-[#252630]">{initialProfile.emailVerified ? "Verified" : "Pending"}</p>
                <p className="text-[8px] font-medium uppercase tracking-wide text-[#77747D]">Email status</p>
              </div>
            </div>
          </div>
        </section>

        <form onSubmit={saveChanges} noValidate>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch">
            <section className={`${cardClass} order-1 p-3 sm:p-4 lg:col-start-1 lg:row-start-1`}>
              <SectionHeading icon={UserRound} title="Personal Information" className="mb-3" />
              <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2">
                <Field label="Full name" name="fullName" value={values.fullName} onChange={(value) => setField("fullName", value)} maxLength={200} required autoComplete="name" />
                <label className="block min-w-0">
                  <span className={labelClass}>Email address</span>
                  <input className={`${inputClass} cursor-not-allowed text-[#77747D]`} name="email" type="email" value={initialProfile.email} readOnly aria-describedby="email-readonly-note" />
                  <span id="email-readonly-note" className="sr-only">Email changes require a separate verification process.</span>
                </label>
                <Field label="Phone number" name="phone" value={values.phone} onChange={(value) => setField("phone", value)} type="tel" maxLength={20} autoComplete="tel" />
                <Field label="City / Region" name="city" value={values.city} onChange={(value) => setField("city", value)} maxLength={100} autoComplete="address-level2" />
                <Field label="Residential address" name="address" value={values.address} onChange={(value) => setField("address", value)} maxLength={255} className="sm:col-span-2" autoComplete="street-address" />
                <label className="block sm:col-span-2">
                  <span className={labelClass}>About me</span>
                  <textarea id="bio" name="bio" value={values.bio} onChange={(event) => setField("bio", event.target.value)} maxLength={1000} rows={3} aria-describedby="bio-character-count" className="mt-1 min-h-16 w-full resize-y rounded-lg border border-[#E9E5E7] bg-[#F7F6F7] px-3 py-2 text-[11px] leading-relaxed text-[#252630] outline-none transition focus:border-[#C47A80] focus:bg-white focus:ring-2 focus:ring-[#A63842]/10" placeholder="A short description about you" />
                  <span id="bio-character-count" className="mt-1 block text-right text-[8px] text-[#8A8790]">{values.bio.length}/1,000 characters</span>
                </label>
              </div>
            </section>

            <section className={`${cardClass} order-3 p-3 sm:p-4 lg:col-start-1 lg:row-start-2`}>
              <SectionHeading
                icon={Phone}
                title="Emergency Contact"
                detail="Saved emergency contact information"
                className="mb-2"
                action={<button type="submit" disabled={isSaving || !isDirty} className="inline-flex h-7 shrink-0 items-center justify-center rounded-md bg-[#A63842] px-3 text-[9px] font-semibold text-white transition hover:bg-[#8E303A] disabled:cursor-not-allowed disabled:opacity-60">{isSaving ? "Updating…" : "Update"}</button>}
              />
              <Field label="Emergency contact" name="emergencyContact" value={values.emergencyContact} onChange={(value) => setField("emergencyContact", value)} maxLength={50} compact />
            </section>

            <section className={`${cardClass} order-2 p-3 sm:p-4 lg:col-start-2 lg:row-start-1`}>
              <SectionHeading
                icon={Heart}
                title="My Pet Family"
                detail={`${initialProfile.pets.length} ${initialProfile.pets.length === 1 ? "companion" : "companions"}`}
                className="mb-3"
                action={<Link href="/owner/pets" className="inline-flex items-center gap-1 text-[9px] font-semibold text-[#A63842] hover:underline">View My Pets <ChevronRight size={11} /></Link>}
              />
              {initialProfile.pets.length ? (
                <div className="space-y-1">
                  {initialProfile.pets.slice(0, 4).map((pet) => (
                    <Link key={pet.id} href={`/owner/pets/${pet.id}`} className="group flex min-w-0 items-center gap-2.5 rounded-lg border border-[#F0E6E7] px-2 py-1.5 transition hover:border-[#D9B8BB] hover:bg-[#FFFCFC]">
                      <span className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[#FFF1F2] text-[#A63842]">
                        {pet.photo ? <Image src={pet.photo} alt="" fill unoptimized sizes="32px" className="object-cover" /> : <PawPrint size={14} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[10px] font-semibold text-[#252630]">{pet.name}</span>
                        <span className="mt-0.5 block truncate text-[8px] text-[#77747D]">{[pet.species || "Pet", pet.breed, pet.age == null ? null : `${pet.age} ${pet.age === 1 ? "year" : "years"} old`].filter(Boolean).join(" · ")}</span>
                      </span>
                      <ChevronRight size={12} className="shrink-0 text-[#AAA5AC] transition group-hover:translate-x-0.5" />
                    </Link>
                  ))}
                  {initialProfile.pets.length > 4 && <p className="px-1 pt-1 text-[9px] text-[#77747D]">And {initialProfile.pets.length - 4} more. <Link href="/owner/pets" className="font-semibold text-[#A63842] hover:underline">See all pets</Link></p>}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[#E8D7D9] bg-[#FFFCFC] px-4 py-4 text-center">
                  <PawPrint size={18} className="mx-auto text-[#B9868A]" />
                  <p className="mt-1.5 text-[10px] font-semibold text-[#45434A]">No pets registered yet</p>
                  <p className="mt-0.5 text-[9px] text-[#85828B]">Add a pet to start building your family profile.</p>
                </div>
              )}
              <Link href="/owner/pets/add" className="mt-2 flex h-8 items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#DABFC2] text-[9px] font-semibold text-[#A63842] transition hover:bg-[#FFF8F8]"><Plus size={12} /> Add Another Pet</Link>
            </section>

            <section className={`${cardClass} order-4 p-3 sm:p-4 lg:col-start-2 lg:row-start-2`}>
              <SectionHeading icon={AlertCircle} title="Preferences & Alerts" detail="These choices save with your profile." className="mb-2" />
              <div className="space-y-1">
                {([
                  { key: "bookingUpdatesEnabled", title: "Booking Updates & Check-ins", description: "Store in-app booking status notifications. SMS and push alerts are not configured." },
                  { key: "caregiverMessagesEnabled", title: "Caregiver Messages", description: "Store in-app message notification records. Email and push delivery are not configured." },
                  { key: "newsletterEnabled", title: "Newsletter & Seasonal Care Tips", description: "Save your subscription choice. Newsletter email delivery is not configured yet." },
                ] as const).map(({ key, title, description }) => (
                  <div key={key} className="flex items-center justify-between gap-3 rounded-lg px-1 py-1">
                    <div className="min-w-0"><p className="text-[9px] font-semibold text-[#45434A]">{title}</p><p className="mt-px text-[8px] leading-relaxed text-[#8A8790]">{description}</p></div>
                    <PreferenceSwitch label={title} checked={values[key]} onChange={(checked) => setField(key, checked)} />
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section id="identity-verification" className={`${cardClass} mt-4 p-4 sm:p-5`}>
            <SectionHeading icon={ShieldCheck} title="Identity Verification" detail="Upload the three required images to submit your identity documents." action={<span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[8px] font-semibold ${identityVerification.status === "approved" ? "bg-emerald-50 text-emerald-700" : identityVerification.status === "rejected" ? "bg-rose-50 text-rose-700" : "bg-[#F3F1F3] text-[#77747D]"}`}><CircleHelp size={10} /> {verificationLabel(identityVerification.status)}</span>} />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {verificationDocuments.map(({ type, label }) => {
                const document = identityVerification.documents.find((item) => item.type === type);
                const canEditDocument = identityVerification.status === "not_submitted" || identityVerification.status === "rejected";
                return (
                  <div key={type} className="rounded-lg bg-[#F7F6F7] px-2.5 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-white text-[#85828B]">
                        {document ? <Image src={document.previewUrl} alt={`${label} preview`} fill unoptimized sizes="40px" className="object-cover" /> : <FileCheck2 size={15} />}
                      </span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-[9px] font-semibold text-[#45434A]">{label}</span><span className="mt-0.5 block text-[8px] text-[#8A8790]">{document ? "Uploaded securely" : "Not uploaded"}</span></span>
                      {document && canEditDocument && <button type="button" onClick={() => removeVerificationDocument(type)} disabled={documentBusy !== ""} aria-label={`Remove ${label}`} title={`Remove ${label}`} className="grid size-7 shrink-0 place-items-center rounded-md text-[#A63842] hover:bg-white disabled:opacity-50"><Trash2 size={13} /></button>}
                    </div>
                    {canEditDocument && (
                      <label className="mt-2 inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-md border border-[#E9D7D9] bg-white px-2.5 text-[9px] font-semibold text-[#A63842] hover:bg-[#FFF8F8] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#A63842]">
                        <Upload size={11} /> {document ? "Replace" : "Upload"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={documentBusy !== ""} onChange={(event) => { void uploadVerificationDocument(type, event.target.files?.[0] ?? null); event.target.value = ""; }} />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
            {identityVerification.status === "rejected" && identityVerification.rejectionReason && <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[9px] text-rose-800"><strong>Rejection reason:</strong> {identityVerification.rejectionReason}</p>}
            {identityVerification.status === "pending" && <p className="mt-3 rounded-lg bg-[#FFFCFC] px-2.5 py-2 text-[9px] leading-relaxed text-[#77747D]">Your documents are submitted and awaiting an administrator review.</p>}
            {identityVerification.status === "approved" && <p className="mt-3 rounded-lg bg-emerald-50 px-2.5 py-2 text-[9px] leading-relaxed text-emerald-800">Your identity verification was approved by an administrator.</p>}
            {(identityVerification.status === "not_submitted" || identityVerification.status === "rejected") && (
              <button type="button" onClick={submitVerification} disabled={documentBusy !== "" || identityVerification.documents.length !== verificationDocuments.length} className="mt-3 inline-flex h-9 items-center justify-center rounded-md bg-[#A63842] px-4 text-[10px] font-semibold text-white transition hover:bg-[#8E303A] disabled:cursor-not-allowed disabled:opacity-50">{documentBusy === "submit" ? "Submitting…" : "Submit for Verification"}</button>
            )}
            {verificationError && <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[9px] text-rose-800">{verificationError}</p>}
            {verificationSuccess && <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[9px] text-emerald-800">{verificationSuccess}</p>}
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-[#FFFCFC] px-2.5 py-2 text-[8px] leading-relaxed text-[#77747D]"><ShieldCheck size={12} className="mt-0.5 shrink-0 text-[#A63842]" />Documents use private storage and are only viewable through your signed-in owner account. Administrator review tools are not yet available, so submitted documents will remain Pending until those tools are implemented. Email verification does not verify your identity.</p>
          </section>

          {error && <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] text-rose-800"><AlertCircle size={12} className="mr-1 inline" />{error}</p>}
          {success && <p role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[10px] text-emerald-800"><Check size={12} className="mr-1 inline" />{success}</p>}

          <p className="mt-4 flex items-start gap-1.5 text-[10px] leading-relaxed text-[#85828B]"><CircleHelp size={13} className="mt-0.5 shrink-0 text-[#A63842]" />Unsaved changes will be discarded if you navigate away without saving.</p>
          <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={cancelChanges} className="inline-flex h-10 items-center justify-center rounded-md border border-[#eedddd] bg-white px-5 text-[13px] font-medium text-[#7a6768] transition hover:bg-[#fff8f8]">Cancel</button>
            <button type="submit" disabled={isSaving || !isDirty} className="inline-flex h-10 items-center justify-center rounded-md bg-[#b54a50] px-5 text-[13px] font-medium text-white transition hover:bg-[#a94046] disabled:cursor-not-allowed disabled:opacity-60"><Save size={14} className="mr-1.5" />{isSaving ? "Saving…" : "Save Changes"}</button>
          </div>
        </form>
      </div>
    </main>
  );
}
