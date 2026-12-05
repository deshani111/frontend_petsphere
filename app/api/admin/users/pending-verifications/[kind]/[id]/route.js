import { NextResponse } from "next/server";
import { getCurrentAdmin } from "../../../../../../../modules/admin/admin.service";
import { approveVerification } from "../../../../../../../modules/admin/verifications.service";

export async function PATCH(request, { params }) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ message: "Admin access is required." }, { status: 403 });
  }

  const { kind, id } = await params;
  if (!["owner", "sitter"].includes(kind) || !/^[1-9]\d*$/.test(id)) {
    return NextResponse.json({ message: "Verification application was not found." }, { status: 404 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid verification action." }, { status: 400 });
  }
  if (body?.action !== "approve") {
    return NextResponse.json({ message: "Unsupported verification action." }, { status: 400 });
  }

  try {
    const result = await approveVerification(kind, id, admin.id);
    if (result.outcome === "not_pending") {
      return NextResponse.json({ message: "This application is no longer pending review." }, { status: 409 });
    }
    if (result.outcome === "documents_incomplete") {
      return NextResponse.json({ message: "The required verification documents are incomplete." }, { status: 409 });
    }
    if (result.outcome === "invalid_kind") {
      return NextResponse.json({ message: "Verification application was not found." }, { status: 404 });
    }
    const message = result.accountStatus === "suspended"
      ? "Verification approved. The account remains suspended."
      : "Verification approved. The account is now active.";
    return NextResponse.json({ message });
  } catch (error) {
    console.error("Verification approval failed:", error);
    return NextResponse.json({ message: "Verification could not be approved." }, { status: 500 });
  }
}
