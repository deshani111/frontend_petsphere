import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getCurrentSitter, serialize } from "../../../../modules/sitter/sitter.service";
import { pricingBasisForService, pricingUnitForService } from "../../../../modules/bookings/booking-rules.mjs";

const ALLOWED_SERVICE_NAMES = new Set([
  "Pet Sitting",
  "Pet Boarding",
  "Pet Training",
  "Pet Grooming",
  "Dog Walking",
]);

const shape = (row) => ({
  id: row.service_type_id.toString(),
  name: row.service_type.name,
  description: row.service_type.description ?? "",
  basis: pricingBasisForService(row.service_type.name, row.pricing_basis),
  duration: row.duration_minutes,
  price: Number(row.price),
  unit: pricingUnitForService(row.service_type.name, row.pricing_unit),
  active: row.is_active,
});

export async function GET() {
  const sitter = await getCurrentSitter();
  if (!sitter) return NextResponse.json({ message: "Sitter access is required." }, { status: 401 });
  const rows = await prisma.pet_sitter_service.findMany({
    where: { sitter_id: sitter.sitter_id },
    include: { service_type: true },
    orderBy: { service_type_id: "asc" },
  });
  return NextResponse.json({
    services: serialize(rows.filter((row) => ALLOWED_SERVICE_NAMES.has(row.service_type.name)).map(shape)),
  });
}

export async function POST(request) {
  const sitter = await getCurrentSitter();
  if (!sitter) return NextResponse.json({ message: "Sitter access is required." }, { status: 401 });
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid service data." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const price = Number(body.price);
  const unit = pricingUnitForService(name, typeof body.unit === "string" ? body.unit.trim() : "session");
  if (!ALLOWED_SERVICE_NAMES.has(name) || !Number.isFinite(price) || price <= 0 || !unit) {
    return NextResponse.json({ message: "Select a supported service and enter a valid price and unit." }, { status: 400 });
  }

  let type = await prisma.service_type.findFirst({ where: { name } });
  if (!type) type = await prisma.service_type.create({ data: { name, description: description || null } });
  const service = await prisma.pet_sitter_service.upsert({
    where: { sitter_id_service_type_id: { sitter_id: sitter.sitter_id, service_type_id: type.service_type_id } },
    update: { price, pricing_unit: unit, pricing_basis: pricingBasisForService(name, "booking"), is_active: body.active !== false },
    create: { sitter_id: sitter.sitter_id, service_type_id: type.service_type_id, price, pricing_unit: unit, pricing_basis: pricingBasisForService(name, "booking"), is_active: body.active !== false },
    include: { service_type: true },
  });
  return NextResponse.json({ service: serialize(shape(service)) }, { status: 201 });
}
