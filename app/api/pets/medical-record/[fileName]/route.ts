import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getCurrentOwnerId } from "../../../../../lib/session";
import { prisma } from "../../../../../lib/prisma";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ fileName: string }> }) {
  const ownerId = await getCurrentOwnerId();
  if (!ownerId) {
    return NextResponse.json({ message: "Please log in as a pet owner." }, { status: 401 });
  }

  const { fileName } = await context.params;
  if (!/^[0-9]+-[0-9a-f-]+\.(jpg|jpeg|png|webp|pdf)$/i.test(fileName)) {
    return NextResponse.json({ message: "Document not found." }, { status: 404 });
  }
  if (!fileName.startsWith(`${ownerId}-`)) {
    return NextResponse.json({ message: "Document not found." }, { status: 404 });
  }

  const pet = await prisma.pet.findFirst({
    where: {
      owner_id: ownerId,
      OR: [
        { medical_report: `/api/pets/medical-record/${fileName}` },
        { photo: `/api/pets/medical-record/${fileName}` },
      ],
    },
    select: { pet_id: true },
  });
  if (!pet) {
    return NextResponse.json({ message: "Document not found." }, { status: 404 });
  }

  const filePath = path.join(process.cwd(), "storage", "pet-records", fileName);
  const file = await readFile(filePath).catch(() => null);
  if (!file) {
    return NextResponse.json({ message: "Document not found." }, { status: 404 });
  }

  const extension = path.extname(fileName).toLowerCase();
  const contentType = extension === ".pdf"
    ? "application/pdf"
    : extension === ".png"
      ? "image/png"
      : extension === ".webp"
        ? "image/webp"
        : "image/jpeg";

  return new NextResponse(file, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
