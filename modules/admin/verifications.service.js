import { prisma } from "../../lib/prisma";
import { OWNER_VERIFICATION_DOCUMENT_TYPES } from "../owner/identity-verification-storage";
import { VERIFICATION_DOCUMENT_TYPES } from "../sitter/verification-documents";

function hasRequiredDocuments(documents, requiredTypes) {
  const submittedTypes = new Set(documents.map((document) => document.document_type));
  return requiredTypes.every((type) => submittedTypes.has(type));
}

function matchesSearch(record, search) {
  if (!search) return true;
  const value = search.toLowerCase();
  return `${record.name} ${record.email} ${record.id}`.toLowerCase().includes(value);
}

export async function listPendingVerifications({ search = "", status = "all", sort = "newest" } = {}) {
  const [sitters, owners] = await Promise.all([
    prisma.pet_sitter.findMany({
      where: { is_verified: false },
      include: {
        users: {
          select: { user_id: true, first_name: true, last_name: true, email: true },
        },
        verification_documents: {
          where: { document_type: { in: VERIFICATION_DOCUMENT_TYPES } },
          orderBy: { submitted_at: "desc" },
          select: { document_id: true, document_type: true, submitted_at: true },
        },
      },
    }),
    prisma.owner_identity_verification.findMany({
      where: { status: "pending" },
      include: {
        pet_owner: {
          select: {
            owner_id: true,
            users: {
              select: { user_id: true, first_name: true, last_name: true, email: true },
            },
          },
        },
        documents: {
          select: { document_id: true, document_type: true, updated_at: true },
        },
      },
    }),
  ]);

  const records = [
    ...sitters
      .filter((sitter) => hasRequiredDocuments(sitter.verification_documents, VERIFICATION_DOCUMENT_TYPES))
      .map((sitter) => {
        const applied = sitter.verification_documents.reduce(
          (latest, document) => document.submitted_at > latest ? document.submitted_at : latest,
          sitter.verification_documents[0].submitted_at,
        );
        return {
          id: `sitter-${sitter.sitter_id}`,
          applicantId: sitter.sitter_id.toString(),
          userId: sitter.users.user_id.toString(),
          kind: "sitter",
          name: `${sitter.users.first_name} ${sitter.users.last_name}`.trim(),
          email: sitter.users.email,
          applied: applied.toISOString(),
          status: "in_review",
          documents: sitter.verification_documents.map((document) => ({
            id: document.document_id.toString(),
            type: document.document_type,
            url: `/api/admin/users/pending-verifications/sitter/${sitter.sitter_id}/documents/${document.document_type}`,
            submittedAt: document.submitted_at.toISOString(),
          })),
        };
      }),
    ...owners
      .filter((verification) => hasRequiredDocuments(verification.documents, OWNER_VERIFICATION_DOCUMENT_TYPES))
      .map((verification) => ({
        id: `owner-${verification.owner_id}`,
        applicantId: verification.owner_id.toString(),
        userId: verification.pet_owner.users.user_id.toString(),
        kind: "owner",
        name: `${verification.pet_owner.users.first_name} ${verification.pet_owner.users.last_name}`.trim(),
        email: verification.pet_owner.users.email,
        applied: verification.submitted_at.toISOString(),
        status: "pending",
        documents: verification.documents.map((document) => ({
          id: document.document_id.toString(),
          type: document.document_type,
          url: `/api/admin/users/pending-verifications/owner/${verification.owner_id}/documents/${document.document_type}`,
          submittedAt: document.updated_at.toISOString(),
        })),
      })),
  ];

  return records
    .filter((record) => (status === "all" || record.status === status) && matchesSearch(record, String(search).trim()))
    .sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      return sort === "oldest"
        ? new Date(a.applied) - new Date(b.applied)
        : new Date(b.applied) - new Date(a.applied);
    });
}

export async function approveVerification(kind, applicantId, reviewerUserId) {
  const id = BigInt(applicantId);
  const reviewerId = BigInt(reviewerUserId);

  return prisma.$transaction(async (tx) => {
    if (kind === "sitter") {
      const sitter = await tx.pet_sitter.findUnique({
        where: { sitter_id: id },
        include: {
          users: { select: { user_id: true, account_status: true } },
          verification_documents: { select: { document_type: true } },
        },
      });
      if (!sitter || sitter.is_verified) return { outcome: "not_pending" };
      if (!hasRequiredDocuments(sitter.verification_documents, VERIFICATION_DOCUMENT_TYPES)) {
        return { outcome: "documents_incomplete" };
      }

      const updated = await tx.pet_sitter.updateMany({
        where: { sitter_id: id, is_verified: false },
        data: { is_verified: true },
      });
      if (!updated.count) return { outcome: "not_pending" };

      await tx.users.update({
        where: { user_id: sitter.users.user_id },
        data: {
          is_verified: true,
          ...(sitter.users.account_status === "suspended" ? {} : { account_status: "active" }),
        },
      });
      return {
        outcome: "approved",
        accountStatus: sitter.users.account_status === "suspended" ? "suspended" : "active",
      };
    }

    if (kind === "owner") {
      const verification = await tx.owner_identity_verification.findUnique({
        where: { owner_id: id },
        include: {
          pet_owner: {
            select: {
              users: { select: { user_id: true, account_status: true } },
            },
          },
          documents: { select: { document_type: true } },
        },
      });
      if (!verification || verification.status !== "pending") return { outcome: "not_pending" };
      if (!hasRequiredDocuments(verification.documents, OWNER_VERIFICATION_DOCUMENT_TYPES)) {
        return { outcome: "documents_incomplete" };
      }

      const updated = await tx.owner_identity_verification.updateMany({
        where: { owner_id: id, status: "pending" },
        data: {
          status: "approved",
          reviewed_at: new Date(),
          reviewed_by_user_id: reviewerId,
          rejection_reason: null,
        },
      });
      if (!updated.count) return { outcome: "not_pending" };

      const user = verification.pet_owner.users;
      await tx.users.update({
        where: { user_id: user.user_id },
        data: {
          is_verified: true,
          ...(user.account_status === "suspended" ? {} : { account_status: "active" }),
        },
      });
      return {
        outcome: "approved",
        accountStatus: user.account_status === "suspended" ? "suspended" : "active",
      };
    }

    return { outcome: "invalid_kind" };
  }, { isolationLevel: "Serializable" });
}
