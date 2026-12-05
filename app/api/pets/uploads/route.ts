import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { getCurrentOwnerId } from "../../../../lib/session";
import { hasExpectedFileSignature } from "../../../../lib/file-security";

export const runtime = "nodejs";

const ALLOWED_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
  ["image/bmp", ".bmp"],
  ["application/pdf", ".pdf"],
]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request) {
  const ownerId = await getCurrentOwnerId();

  if (!ownerId) {
    return NextResponse.json({ message: "Please log in as a pet owner." }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ message: "Please select a file." }, { status: 400 });
    }

    const extension = ALLOWED_TYPES.get(file.type);
    if (!extension) {
      return NextResponse.json(
        { message: "Only JPEG, PNG, WEBP, GIF, BMP, or PDF files are allowed." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { message: "The file must be between 1 byte and 5MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!hasExpectedFileSignature(file.type, buffer)) {
      return NextResponse.json(
        { message: "The file content does not match a supported image or PDF." },
        { status: 400 }
      );
    }

    const uploadDirectory = path.join(process.cwd(), "storage", "pet-records");
    await mkdir(uploadDirectory, { recursive: true });

    const fileName = `${ownerId}-${randomUUID()}${extension}`;
    await writeFile(path.join(uploadDirectory, fileName), buffer);

    return NextResponse.json({ url: `/api/pets/medical-record/${fileName}` }, { status: 201 });
  } catch (error) {
    console.error("Pet file upload failed:", error);
    return NextResponse.json(
      { message: "Could not upload the file. Please try again." },
      { status: 500 }
    );
  }
}
