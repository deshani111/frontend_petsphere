import { NextResponse } from "next/server";
import { getCurrentOwnerId, getCurrentSession } from "../../../../../lib/session";
import { prisma } from "../../../../../lib/prisma";
import { OWNER_VERIFICATION_DOCUMENT_TYPES } from "../../../../../modules/owner/identity-verification-storage";
import { getOwnerIdentityVerification } from "../../../../../modules/owner/owner-verification";

export const runtime = "nodejs";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ message: "Please log in as a pet owner." }, { status: 401 });
  if (session.role !== "pet_owner") return NextResponse.json({ message: "Owner access is required." }, { status: 403 });
  const ownerId = await getCurrentOwnerId();
  if (!ownerId) return NextResponse.json({ message: "Owner profile was not found." }, { status: 404 });

  const verification = await getOwnerIdentityVerification(ownerId);
  return NextResponse.json({ verification }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ message: "Please log in as a pet owner." }, { status: 401 });
  if (session.role !== "pet_owner") return NextResponse.json({ message: "Owner access is required." }, { status: 403 });
  const ownerId = await getCurrentOwnerId();
  if (!ownerId) return NextResponse.json({ message: "Owner profile was not found." }, { status: 404 });

  try {
    await prisma.$transaction(async (tx) => {
      const verification = await tx.owner_identity_verification.findUnique({
        where: { owner_id: ownerId },
        include: { documents: { select: { document_type: true } } },
      });
      if (!verification) throw new Error("Upload all three documents before submitting.");
      if (verification.status !== "not_submitted") throw new Error("These documents cannot be submitted in their current status.");
      const submitted = new Set(verification.documents.map((document) => document.document_type));
      if (!OWNER_VERIFICATION_DOCUMENT_TYPES.every((type) => submitted.has(type))) {
        throw new Error("Upload the NIC front, NIC back, and selfie holding your NIC before submitting.");
      }

      await tx.owner_identity_verification.update({
        where: { owner_id: ownerId },
        data: { status: "pending", submitted_at: new Date(), rejection_reason: null },
      });
    }, { isolationLevel: "Serializable" });

    return NextResponse.json({
      message: "Documents submitted for verification.",
      verification: await getOwnerIdentityVerification(ownerId),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to submit your documents.";
    const status = message.includes("cannot be submitted") ? 409 : message.includes("Upload") ? 400 : 500;
    if (status === 500) console.error("Owner verification submission failed:", error);
    return NextResponse.json({ message: status === 500 ? "Unable to submit your documents." : message }, { status });
  }
}
