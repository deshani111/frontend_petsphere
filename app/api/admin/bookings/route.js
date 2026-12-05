import { NextResponse } from "next/server";
import { getCurrentAdmin } from "../../../../modules/admin/admin.service";
import { listAdminBookings } from "../../../../modules/admin/bookings.service";

const databaseErrorCodes = new Set(["P1000", "P1001", "P1002", "P1003", "P1017", "P2024"]);

export async function GET(request) {
  try {
    const admin = await getCurrentAdmin();

    if (!admin) {
      return NextResponse.json({ message: "Admin access is required." }, { status: 403 });
    }

    const query = new URL(request.url).searchParams;
    const result = await listAdminBookings({
      page: query.get("page") || 1,
      pageSize: query.get("pageSize") || 8,
      status: query.get("status") || "all",
      search: query.get("search") || "",
      from: query.get("from") || "",
      to: query.get("to") || "",
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Admin bookings data could not be loaded:", error);

    if (
      databaseErrorCodes.has(error?.code) ||
      error?.name === "PrismaClientInitializationError"
    ) {
      return NextResponse.json(
        { message: "Bookings are temporarily unavailable because the database connection failed." },
        { status: 503 },
      );
    }

    if (error?.message === "Invalid booking status filter." || error?.message === "Invalid booking date range.") {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json(
      { message: "Booking data could not be loaded." },
      { status: 500 },
    );
  }
}
