import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { getCurrentSitter } from "../../../../../modules/sitter/sitter.service";
import { pricingBasisForService, pricingUnitForService } from "../../../../../modules/bookings/booking-rules.mjs";

const ALLOWED_SERVICE_NAMES = new Set([
  "Pet Sitting",
  "Pet Boarding",
  "Pet Training",
  "Pet Grooming",
  "Dog Walking",
]);

export async function PATCH(request, { params }) {
  const sitter = await getCurrentSitter();
  if (!sitter) return NextResponse.json({ message: "Sitter access is required." }, { status: 401 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid service data." }, { status: 400 });
  }

  const id = BigInt((await params).id);
  const existing = await prisma.pet_sitter_service.findUnique({
    where: { sitter_id_service_type_id: { sitter_id: sitter.sitter_id, service_type_id: id } },
    include: { service_type: true },
  });
  if (!existing) return NextResponse.json({ message: "Service not found." }, { status: 404 });
  if (!ALLOWED_SERVICE_NAMES.has(existing.service_type.name)) {
    return NextResponse.json({ message: "Unsupported service." }, { status: 400 });
  }

  const data = {
    pricing_unit: pricingUnitForService(existing.service_type.name, existing.pricing_unit),
    pricing_basis: pricingBasisForService(existing.service_type.name, existing.pricing_basis),
  };
  if (body.basis !== undefined) {
    const basis = pricingBasisForService(existing.service_type.name, body.basis);
    if (!["booking", "pet"].includes(body.basis) || basis !== body.basis) {
      return NextResponse.json({
        message: basis !== body.basis ? "This service is priced per booking." : "Choose per-booking or per-pet pricing.",
      }, { status: 400 });
    }
    data.pricing_basis = basis;
  }
  if (body.duration !== undefined) {
    if (!Number.isInteger(body.duration) || body.duration < 15 || body.duration > 720) {
      return NextResponse.json({ message: "Duration must be 15-720 minutes." }, { status: 400 });
    }
    data.duration_minutes = body.duration;
  }
  if (typeof body.active === "boolean") data.is_active = body.active;
  if (body.price !== undefined) {
    const price = Number(body.price);
    if (!Number.isFinite(price) || price < 0 || price > 99999999.99 || !/^\d+(\.\d{1,2})?$/.test(String(body.price))) {
      return NextResponse.json({ message: "Price must be a positive amount." }, { status: 400 });
    }
    data.price = price;
  }

  const service = await prisma.pet_sitter_service.updateMany({
    where: { sitter_id: sitter.sitter_id, service_type_id: id },
    data,
  });
  if (!service.count) return NextResponse.json({ message: "Service not found." }, { status: 404 });
  return NextResponse.json({ message: "Service updated." });
}

export async function DELETE(_, { params }) {
  const sitter = await getCurrentSitter();
  if (!sitter) return NextResponse.json({ message: "Sitter access is required." }, { status: 401 });
  const result = await prisma.pet_sitter_service.deleteMany({
    where: { sitter_id: sitter.sitter_id, service_type_id: BigInt((await params).id) },
  });
  return result.count
    ? NextResponse.json({ message: "Service removed." })
    : NextResponse.json({ message: "Service not found." }, { status: 404 });
}
