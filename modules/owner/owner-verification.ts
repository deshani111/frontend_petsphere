import { prisma } from "../../lib/prisma";
import { isOwnerVerificationDocumentType } from "./identity-verification-storage";

export async function getOwnerIdentityVerification(ownerId: bigint) {
  const record = await prisma.owner_identity_verification.findUnique({
    where: { owner_id: ownerId },
    include: { documents: { select: { document_type: true } } },
  });

  return {
    status: record?.status ?? "not_submitted",
    rejectionReason: record?.rejection_reason ?? null,
    submittedAt: record?.submitted_at?.toISOString() ?? null,
    documents: (record?.documents ?? [])
      .filter((document) => isOwnerVerificationDocumentType(document.document_type))
      .map((document) => ({
        type: document.document_type,
        previewUrl: `/api/owner/profile/verification/documents/${document.document_type}`,
      })),
  };
}
