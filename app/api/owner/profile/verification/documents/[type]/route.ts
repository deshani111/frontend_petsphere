import { NextResponse } from "next/server";
import { getCurrentOwnerId, getCurrentSession } from "../../../../../../../lib/session";
import { prisma } from "../../../../../../../lib/prisma";
import {
  deleteOwnerVerificationDocument,
  getOwnerVerificationDocument,
  isOwnerVerificationDocumentType,
  OwnerVerificationFileError,
  OwnerVerificationStorageConfigurationError,
  saveOwnerVerificationDocument,
} from "../../../../../../../modules/owner/identity-verification-storage";
import { getOwnerIdentityVerification } from "../../../../../../../modules/owner/owner-verification";

export const runtime = "nodejs";

async function resolveOwner() {
  const session = await getCurrentSession();
  if (!session) return { response: NextResponse.json({ message: "Please log in as a pet owner." }, { status: 401 }) };
  if (session.role !== "pet_owner") return { response: NextResponse.json({ message: "Owner access is required." }, { status: 403 }) };
  const ownerId = await getCurrentOwnerId();
  if (!ownerId) return { response: NextResponse.json({ message: "Owner profile was not found." }, { status: 404 }) };
  return { ownerId };
}

async function ensureVerificationRecord(ownerId: bigint) {
  try {
    return await prisma.owner_identity_verification.upsert({
      where: { owner_id: ownerId },
      create: { owner_id: ownerId },
      update: {},
      select: { verification_id: true, status: true },
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return prisma.owner_identity_verification.findUniqueOrThrow({
        where: { owner_id: ownerId },
        select: { verification_id: true, status: true },
      });
    }
    throw error;
  }
}

export async function GET(_request: Request, context: { params: Promise<{ type: string }> }) {
  const auth = await resolveOwner();
  if ("response" in auth) return auth.response;
  const { ownerId } = auth;
  const { type } = await context.params;
  if (!isOwnerVerificationDocumentType(type)) return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });

  const document = await prisma.owner_identity_verification_document.findFirst({
    where: { document_type: type, verification: { is: { owner_id: ownerId } } },
    select: { storage_path: true, content_type: true },
  });
  if (!document) {
    console.warn("Owner verification preview metadata was not found.", { ownerId: ownerId.toString(), documentType: type });
    return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
  }

  try {
    const stored = await getOwnerVerificationDocument(document.storage_path, ownerId, type);
    if (!stored) {
      console.error("Owner verification preview file is missing from local storage.", {
        ownerId: ownerId.toString(),
        documentType: type,
        storageKey: document.storage_path,
      });
      return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
    }
    return new NextResponse(new Uint8Array(stored.data), {
      headers: {
        "Content-Type": stored.contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    if (error instanceof OwnerVerificationFileError) {
      console.error("Owner verification preview storage key was rejected.", {
        ownerId: ownerId.toString(),
        documentType: type,
        message: error.message,
      });
      return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
    }
    console.error("Owner verification preview failed.", { ownerId: ownerId.toString(), documentType: type, error });
    return NextResponse.json({ message: "Verification document could not be loaded." }, { status: 503 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ type: string }> }) {
  const auth = await resolveOwner();
  if ("response" in auth) return auth.response;
  const { ownerId } = auth;
  const { type } = await context.params;
  if (!isOwnerVerificationDocumentType(type)) return NextResponse.json({ message: "Invalid verification document type." }, { status: 400 });

  let storedPath = "";
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ message: "Choose an image to upload." }, { status: 400 });

    const current = await ensureVerificationRecord(ownerId);
    if (current.status !== "not_submitted" && current.status !== "rejected") {
      return NextResponse.json({ message: "Submitted documents can no longer be changed." }, { status: 409 });
    }
    const previous = await prisma.owner_identity_verification_document.findUnique({
      where: { verification_id_document_type: { verification_id: current.verification_id, document_type: type } },
      select: { storage_path: true },
    });
    const stored = await saveOwnerVerificationDocument(ownerId, type, file);
    storedPath = stored.storagePath;

    await prisma.$transaction(async (tx) => {
      const unlocked = await tx.owner_identity_verification.updateMany({
        where: { owner_id: ownerId, status: { in: ["not_submitted", "rejected"] } },
        data: { status: "not_submitted", rejection_reason: null, reviewed_at: null, reviewed_by_user_id: null },
      });
      if (!unlocked.count) throw new Error("Submitted documents can no longer be changed.");
      const verification = await tx.owner_identity_verification.findUniqueOrThrow({
        where: { owner_id: ownerId },
        select: { verification_id: true },
      });
      await tx.owner_identity_verification_document.upsert({
        where: { verification_id_document_type: { verification_id: verification.verification_id, document_type: type } },
        create: {
          verification_id: verification.verification_id,
          document_type: type,
          storage_path: stored.storagePath,
          content_type: stored.contentType,
        },
        update: { storage_path: stored.storagePath, content_type: stored.contentType, updated_at: new Date() },
      });
    }, { isolationLevel: "Serializable" });

    if (previous?.storage_path && previous.storage_path !== stored.storagePath) {
      await deleteOwnerVerificationDocument(previous.storage_path, ownerId, type).catch(() => null);
    }
    return NextResponse.json({ verification: await getOwnerIdentityVerification(ownerId) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (storedPath) await deleteOwnerVerificationDocument(storedPath, ownerId, type).catch(() => null);
    if (error instanceof OwnerVerificationFileError) return NextResponse.json({ message: error.message }, { status: 400 });
    if (error instanceof OwnerVerificationStorageConfigurationError) {
      console.error("Owner identity storage configuration error:", error.message);
      return NextResponse.json({ message: "Identity document storage is not configured for this environment." }, { status: 503 });
    }
    const conflict = error instanceof Error && error.message.includes("can no longer be changed");
    if (conflict) return NextResponse.json({ message: error.message }, { status: 409 });
    console.error("Owner verification document upload failed:", error);
    return NextResponse.json({ message: "Unable to upload this document securely." }, { status: 503 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ type: string }> }) {
  const auth = await resolveOwner();
  if ("response" in auth) return auth.response;
  const { ownerId } = auth;
  const { type } = await context.params;
  if (!isOwnerVerificationDocumentType(type)) return NextResponse.json({ message: "Invalid verification document type." }, { status: 400 });

  try {
    const current = await prisma.owner_identity_verification.findUnique({
      where: { owner_id: ownerId },
      select: { verification_id: true, status: true },
    });
    if (!current) return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
    if (current.status !== "not_submitted" && current.status !== "rejected") {
      return NextResponse.json({ message: "Submitted documents can no longer be changed." }, { status: 409 });
    }
    const document = await prisma.owner_identity_verification_document.findUnique({
      where: { verification_id_document_type: { verification_id: current.verification_id, document_type: type } },
      select: { storage_path: true },
    });
    if (!document) return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });

    await prisma.$transaction(async (tx) => {
      const unlocked = await tx.owner_identity_verification.updateMany({
        where: { owner_id: ownerId, status: { in: ["not_submitted", "rejected"] } },
        data: { status: "not_submitted", rejection_reason: null, reviewed_at: null, reviewed_by_user_id: null },
      });
      if (!unlocked.count) throw new Error("Submitted documents can no longer be changed.");
      await tx.owner_identity_verification_document.delete({
        where: { verification_id_document_type: { verification_id: current.verification_id, document_type: type } },
      });
    }, { isolationLevel: "Serializable" });

    await deleteOwnerVerificationDocument(document.storage_path, ownerId, type).catch((error) => {
      console.error("A removed owner verification file could not be deleted from storage.", error);
    });
    return NextResponse.json({ verification: await getOwnerIdentityVerification(ownerId) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const conflict = error instanceof Error && error.message.includes("can no longer be changed");
    if (conflict) return NextResponse.json({ message: error.message }, { status: 409 });
    console.error("Owner verification document removal failed:", error);
    return NextResponse.json({ message: "Unable to remove this document." }, { status: 500 });
  }
}
