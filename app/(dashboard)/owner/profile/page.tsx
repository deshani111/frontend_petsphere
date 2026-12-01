import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  BadgeCheck,
  ChevronRight,
  CircleHelp,
  FileCheck2,
  Heart,
  Mail,
  MapPin,
  PawPrint,
  Phone,
  Plus,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { redirect } from "next/navigation";
import { prisma } from "../../../../lib/prisma";
import { getCurrentSession } from "../../../../lib/session";

const cardClass = "rounded-2xl border border-[#E9E1E2] bg-white shadow-[0_8px_24px_rgba(37,38,48,0.05)]";
const labelClass = "text-xs font-medium text-[#77747D]";
const valueClass = "mt-1 break-words text-sm font-medium leading-relaxed text-[#252630]";

function display(value: string | null | undefined) {
  return value?.trim() || "Not provided";
}

function formatDate(value: Date | null | undefined) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(value);
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "PO";
}

function SectionHeading({ icon: Icon, title, detail, action }: {
  icon: typeof UserRound;
  title: string;
  detail?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#FFF1F2] text-[#A63842]"><Icon size={17} /></span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#252630] sm:text-base">{title}</h2>
          {detail && <p className="mt-1 text-xs leading-relaxed text-[#77747D]">{detail}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function EditProfileLink({ label }: { label: string }) {
  return (
    <Link href="/owner/profile/edit" className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-[#A63842] px-4 text-xs font-semibold text-white transition hover:bg-[#8E303A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A63842]">
      {label}
    </Link>
  );
}

export default async function OwnerProfilePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role !== "pet_owner") redirect("/");

  const userId = BigInt(session.sub);
  const owner = await prisma.pet_owner.findUnique({
    where: { user_id: userId },
    select: {
      address: true,
      city: true,
      emergency_contact: true,
      bio: true,
      booking_updates_enabled: true,
      caregiver_messages_enabled: true,
      newsletter_enabled: true,
      identity_verification: {
        select: {
          status: true,
          rejection_reason: true,
          documents: { select: { document_type: true } },
        },
      },
      users: {
        select: {
          first_name: true,
          last_name: true,
          email: true,
          phone_number: true,
          created_at: true,
          emailVerified: true,
        },
      },
      pet: {
        orderBy: { created_date: "desc" },
        select: {
          pet_id: true,
          pet_name: true,
          species: true,
          breed: true,
          age: true,
          photo: true,
          },
        },
      },
  });

  const profileUser = owner?.users;
  const fullName = `${profileUser?.first_name ?? ""} ${profileUser?.last_name ?? ""}`.trim() || "Pet Owner";
  const pets = owner?.pet ?? [];
  const emailVerified = Boolean(profileUser?.emailVerified);
  const verificationStatus = owner?.identity_verification?.status ?? "not_submitted";
  const verificationStatusLabel = {
    not_submitted: "Not Submitted",
    pending: "Pending",
    approved: "Approved",
    rejected: "Rejected",
  }[verificationStatus];
  const notificationPreferences = [
    { title: "Booking Updates & Check-ins", enabled: owner?.booking_updates_enabled ?? true, detail: "In-app booking status notifications. SMS and push delivery are not configured." },
    { title: "Caregiver Messages", enabled: owner?.caregiver_messages_enabled ?? true, detail: "In-app message notification records. Email and push delivery are not configured." },
  ];
  const activeAlertCount = notificationPreferences.filter(({ enabled }) => enabled).length;
  const submittedDocumentTypes = new Set(owner?.identity_verification?.documents.map((document) => document.document_type) ?? []);

  return (
    <main className="min-h-full bg-[#F6F7F9] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-295">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#252630] sm:text-3xl">My Profile</h1>
                <p className="mt-1 text-sm text-[#77747D]">Your details, pets, and account preferences.</p>
              </div>
              <div className="flex justify-end sm:block"><EditProfileLink label="Edit Profile" /></div>
            </div>

            <section className={`${cardClass} mb-5 p-5 sm:p-6`} aria-label="Profile overview">
              <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="relative grid size-18 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#F8E8E9] text-2xl font-bold text-[#A63842] ring-1 ring-[#EEDFE1] sm:size-20">
                    {initials(fullName)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-[#252630] sm:text-xl">{fullName}</h2>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F3F1F3] px-2.5 py-1 text-[11px] font-semibold text-[#6F6E78]"><PawPrint size={13} /> Pet Owner</span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${emailVerified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                        {emailVerified ? <BadgeCheck size={13} /> : <CircleHelp size={13} />}
                        {emailVerified ? "Email verified" : "Email not verified"}
                      </span>
                    </div>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#6F6E78]">
                      <span className="inline-flex items-center gap-1.5"><Mail size={14} />{display(profileUser?.email)}</span>
                      <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{display(owner?.city)}</span>
                    </p>
                    <p className="mt-2 text-xs text-[#85828B]">Member since {formatDate(profileUser?.created_at)}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 md:min-w-64">
                  <div className="rounded-xl bg-[#FFF8F8] p-4 text-center">
                    <p className="text-xl font-bold leading-none text-[#A63842]">{pets.length}</p>
                    <p className="mt-2 text-[11px] font-medium uppercase tracking-wide text-[#77747D]">Registered pets</p>
                  </div>
                  <div className="rounded-xl bg-[#FFF8F8] p-4 text-center">
                    <p className="text-sm font-bold leading-5 text-[#252630]">{activeAlertCount} of {notificationPreferences.length}</p>
                    <p className="mt-2 text-[11px] font-medium uppercase tracking-wide text-[#77747D]">Active alerts</p>
                  </div>
                </div>
              </div>
            </section>

            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                <section className={`${cardClass} p-5 sm:p-6 md:col-span-2 xl:col-span-2`}>
                  <SectionHeading
                    icon={UserRound}
                    title="Personal Information"
                    action={<EditProfileLink label="Edit Details" />}
                  />
                  <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div><dt className={labelClass}>Full name</dt><dd className={valueClass}>{fullName}</dd></div>
                    <div><dt className={labelClass}>Email address</dt><dd className={valueClass}>{display(profileUser?.email)}</dd></div>
                    <div><dt className={labelClass}>Phone number</dt><dd className={valueClass}>{display(profileUser?.phone_number)}</dd></div>
                    <div><dt className={labelClass}>City / Region</dt><dd className={valueClass}>{display(owner?.city)}</dd></div>
                    <div className="sm:col-span-2"><dt className={labelClass}>Residential address</dt><dd className={valueClass}>{display(owner?.address)}</dd></div>
                    <div className="rounded-xl bg-[#FFF8F8] p-4 sm:col-span-2"><dt className={labelClass}>About me</dt><dd className={valueClass}>{display(owner?.bio)}</dd></div>
                  </dl>
                </section>

                <section className={`${cardClass} p-5 sm:p-6`}>
                  <SectionHeading
                    icon={Heart}
                    title="My Pet Family"
                    detail={`${pets.length} ${pets.length === 1 ? "companion" : "companions"}`}
                    action={<Link href="/owner/pets" className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#A63842] hover:underline">View My Pets <ChevronRight size={12} /></Link>}
                  />
                  {pets.length ? (
                    <div className="space-y-2">
                      {pets.slice(0, 4).map((pet) => (
                        <Link key={pet.pet_id.toString()} href={`/owner/pets/${pet.pet_id.toString()}`} className="group flex min-w-0 items-center gap-3 rounded-xl border border-[#F0E6E7] bg-white p-3 transition hover:border-[#D9B8BB] hover:bg-[#FFFCFC]">
                          <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#FFF1F2] text-[#A63842]">
                            {pet.photo ? <Image src={pet.photo} alt="" fill unoptimized sizes="44px" className="object-cover" /> : <PawPrint size={18} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-[#252630]">{pet.pet_name}</span>
                            <span className="mt-1 block truncate text-xs text-[#77747D]">
                              {[pet.species || "Pet", pet.breed, pet.age == null ? null : `${pet.age} ${pet.age === 1 ? "year" : "years"} old`].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                          <ChevronRight size={14} className="shrink-0 text-[#AAA5AC] transition group-hover:translate-x-0.5" />
                        </Link>
                      ))}
                      {pets.length > 4 && <p className="px-1 pt-1 text-xs text-[#77747D]">And {pets.length - 4} more. <Link href="/owner/pets" className="font-semibold text-[#A63842] hover:underline">See all pets</Link></p>}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#E8D7D9] bg-[#FFFCFC] px-4 py-5 text-center">
                      <PawPrint size={20} className="mx-auto text-[#B9868A]" />
                      <p className="mt-2 text-sm font-semibold text-[#45434A]">No pets registered yet</p>
                      <p className="mt-1 text-xs text-[#85828B]">Add a pet to start building your family profile.</p>
                    </div>
                  )}
                  <Link href="/owner/pets/add" className="mt-4 flex h-10 items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#DABFC2] text-sm font-semibold text-[#A63842] transition hover:bg-[#FFF8F8]"><Plus size={15} /> Add Another Pet</Link>
                </section>

                <section className={`${cardClass} p-5 sm:p-6`}>
                  <SectionHeading
                    icon={Phone}
                    title="Emergency Contact"
                    detail="Saved emergency contact information"
                    action={<EditProfileLink label="Update" />}
                  />
                  <div className="rounded-xl border border-[#F1E7E8] bg-[#FFFCFC] p-4">
                    <p className={labelClass}>Emergency contact</p>
                    <p className={valueClass}>{display(owner?.emergency_contact)}</p>
                  </div>
                </section>

                <section className={`${cardClass} p-5 sm:p-6 md:col-span-2 xl:col-span-2`}>
                  <SectionHeading icon={AlertCircle} title="Preferences & Alerts" detail="Saved notification preferences." />
                  <div className="space-y-3">
                    {notificationPreferences.map(({ title, enabled, detail }) => (
                      <div key={title} className="flex items-center justify-between gap-3 rounded-xl bg-[#FFFCFC] px-4 py-3">
                        <div><p className="text-sm font-semibold text-[#45434A]">{title}</p><p className="mt-1 text-xs leading-relaxed text-[#77747D]">{detail}</p></div>
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${enabled ? "bg-emerald-50 text-emerald-700" : "bg-[#F1EFF1] text-[#77747D]"}`}>{enabled ? "On" : "Off"}</span>
                      </div>
                    ))}
                  </div>
                </section>
            </div>

            <section className={`${cardClass} mt-5 p-5 sm:p-6`}>
              <SectionHeading
                icon={ShieldCheck}
                title="Identity Verification"
                detail="Email verification does not verify your identity."
                action={<span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-semibold ${verificationStatus === "approved" ? "bg-emerald-50 text-emerald-700" : verificationStatus === "rejected" ? "bg-rose-50 text-rose-700" : "bg-[#F3F1F3] text-[#77747D]"}`}><CircleHelp size={11} /> {verificationStatusLabel}</span>}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { type: "nic_front", label: "NIC Front" },
                  { type: "nic_back", label: "NIC Back" },
                  { type: "selfie_with_nic", label: "Selfie Holding NIC" },
                ].map(({ type, label }) => (
                  <div key={type} className="flex min-h-16 items-center gap-3 rounded-xl bg-[#F8F7F8] px-4 py-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-[#85828B]"><FileCheck2 size={17} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-[#45434A]">{label}</span><span className="mt-1 block text-xs text-[#77747D]">{submittedDocumentTypes.has(type) ? "Uploaded securely" : "Not submitted"}</span></span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F1E7E8] bg-[#FFFCFC] px-4 py-3">
                <div className="max-w-3xl">
                  <p className="flex items-start gap-2 text-xs leading-relaxed text-[#77747D]"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#A63842]" />Identity documents are stored privately. Only your signed-in owner account can view them until administrator review tools are implemented.</p>
                  {verificationStatus === "rejected" && owner?.identity_verification?.rejection_reason && <p className="mt-2 text-xs text-rose-700"><strong>Rejection reason:</strong> {owner.identity_verification.rejection_reason}</p>}
                  {verificationStatus === "pending" && <p className="mt-2 text-xs text-[#77747D]">Your documents are awaiting administrator review.</p>}
                </div>
                <Link href="/owner/profile/edit#identity-verification" className="ml-auto inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#A63842] px-4 text-xs font-semibold text-white transition hover:bg-[#8E303A]">Manage Documents</Link>
              </div>
            </section>
          </div>
    </main>
  );
}
