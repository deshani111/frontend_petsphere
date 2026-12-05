import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "../../../../../../../../../lib/prisma";
import { getCurrentAdmin } from "../../../../../../../../../modules/admin/admin.service";
import {
  getOwnerVerificationDocument,
  isOwnerVerificationDocumentType,
} from "../../../../../../../../../modules/owner/identity-verification-storage";
import {
  findVerificationFile,
  isVerificationDocumentType,
} from "../../../../../../../../../modules/sitter/verification-documents";

export const runtime = "nodejs";

const SITTER_CONTENT_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export async function GET(_request, { params }) {
  if (!await getCurrentAdmin()) {
    return NextResponse.json({ message: "Admin access is required." }, { status: 403 });
  }

  const { kind, id, type } = await params;
  if (!/^[1-9]\d*$/.test(id)) {
    return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
  }

  try {
    if (kind === "sitter" && isVerificationDocumentType(type)) {
      const sitterId = BigInt(id);
      const document = await prisma.sitter_verification_document.findUnique({
        where: { sitter_id_document_type: { sitter_id: sitterId, document_type: type } },
        select: { document_id: true },
      });
      if (!document) {
        return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
      }

      const filePath = await findVerificationFile(sitterId, type);
      if (!filePath) {
        return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
      }
      const file = await readFile(filePath);
      const contentType = SITTER_CONTENT_TYPES[path.extname(filePath).toLowerCase()];
      if (!contentType) {
        return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
      }
      return new NextResponse(file, {
        headers: {
          "Content-Type": contentType,
          "Content-Disposition": "inline",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
        },
      });
    }

    if (kind === "owner" && isOwnerVerificationDocumentType(type)) {
      const ownerId = BigInt(id);
      const document = await prisma.owner_identity_verification_document.findFirst({
        where: {
          document_type: type,
          verification: { is: { owner_id: ownerId } },
        },
        select: { storage_path: true },
      });
      if (!document) {
        return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
      }

      const stored = await getOwnerVerificationDocument(document.storage_path, ownerId, type);
      if (!stored) {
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
    }

    return NextResponse.json({ message: "Verification document was not found." }, { status: 404 });
  } catch (error) {
    console.error("Admin verification document could not be loaded:", error);
    return NextResponse.json({ message: "Verification document could not be loaded." }, { status: 500 });
  }
}
