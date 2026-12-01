import { redirect } from "next/navigation";
import { getCurrentSession } from "../../../../../lib/session";
import { prisma } from "../../../../../lib/prisma";
import OwnerProfileEditor from "./profile-editor";

function formatMemberSince(value: Date | null | undefined) {
  if (!value) return "Not available";
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(value);
}

export default async function OwnerEditProfilePage() {
  const session = await getCurrentSession();
  if (!session) redirect("/login");
  if (session.role !== "pet_owner") redirect("/");

  const userId = BigInt(session.sub);
  const owner = await prisma.pet_owner.findUnique({
    where: { user_id: userId },
    select: {
      city: true,
      address: true,
      emergency_contact: true,
      bio: true,
      booking_updates_enabled: true,
      caregiver_messages_enabled: true,
      newsletter_enabled: true,
      identity_verification: {
        select: {
          status: true,
          rejection_reason: true,
          submitted_at: true,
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

  const user = owner?.users;
  const fullName = `${user?.first_name ?? ""} ${user?.last_name ?? ""}`.trim() || "Pet Owner";

  return (
    <OwnerProfileEditor
      initialProfile={{
        fullName,
        email: user?.email ?? "",
        phone: user?.phone_number ?? "",
        city: owner?.city ?? "",
        address: owner?.address ?? "",
        emergencyContact: owner?.emergency_contact ?? "",
        bio: owner?.bio ?? "",
        bookingUpdatesEnabled: owner?.booking_updates_enabled ?? true,
        caregiverMessagesEnabled: owner?.caregiver_messages_enabled ?? true,
        newsletterEnabled: owner?.newsletter_enabled ?? false,
        memberSince: formatMemberSince(user?.created_at),
        emailVerified: Boolean(user?.emailVerified),
        identityVerification: {
          status: owner?.identity_verification?.status ?? "not_submitted",
          rejectionReason: owner?.identity_verification?.rejection_reason ?? null,
          submittedAt: owner?.identity_verification?.submitted_at?.toISOString() ?? null,
          documents: (owner?.identity_verification?.documents ?? []).map((document) => ({
            type: document.document_type,
            previewUrl: `/api/owner/profile/verification/documents/${document.document_type}`,
          })),
        },
        pets: (owner?.pet ?? []).map((pet) => ({
          id: pet.pet_id.toString(),
          name: pet.pet_name,
          species: pet.species,
          breed: pet.breed,
          age: pet.age,
          photo: pet.photo,
        })),
      }}
    />
  );
}
