import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/prisma";
import { getCurrentSitter } from "../../../../../modules/sitter/sitter.service";
const ALLOWED_SERVICE_NAMES = new Set([
  "Pet Sitting",
  "Pet Boarding",
  "Pet Training",
  "Pet Grooming",
  "Dog Walking",
  "Training Session",
  "Grooming Session",
]);
export async function PATCH(request, { params }) { const sitter = await getCurrentSitter(); if (!sitter) return NextResponse.json({ message: "Sitter access is required." }, { status: 401 }); let body; try { body = await request.json(); } catch { return NextResponse.json({ message: "Invalid service data." }, { status: 400 }); } const id = BigInt((await params).id); const existing = await prisma.pet_sitter_service.findUnique({ where: { sitter_id_service_type_id: { sitter_id: sitter.sitter_id, service_type_id: id } }, include: { service_type: true } }); if (!existing) return NextResponse.json({ message: "Service not found." }, { status: 404 }); if (!ALLOWED_SERVICE_NAMES.has(existing.service_type.name)) return NextResponse.json({ message: "Unsupported services cannot be added or updated." }, { status: 400 }); const data = {}; if (typeof body.active === "boolean") data.is_active = body.active; if (body.price !== undefined) { const price = Number(body.price); if (!Number.isFinite(price) || price <= 0) return NextResponse.json({ message: "Price must be a positive amount." }, { status: 400 }); data.price = price; } if (typeof body.unit === "string" && body.unit.trim() && body.unit.trim().length <= 50) data.pricing_unit = body.unit.trim(); const service = await prisma.pet_sitter_service.updateMany({ where: { sitter_id: sitter.sitter_id, service_type_id: id }, data }); if (!service.count) return NextResponse.json({ message: "Service not found." }, { status: 404 }); return NextResponse.json({ message: "Service updated." }); }
export async function DELETE(_, { params }) { const sitter = await getCurrentSitter(); if (!sitter) return NextResponse.json({ message: "Sitter access is required." }, { status: 401 }); const result = await prisma.pet_sitter_service.deleteMany({ where: { sitter_id: sitter.sitter_id, service_type_id: BigInt((await params).id) } }); return result.count ? NextResponse.json({ message: "Service removed." }) : NextResponse.json({ message: "Service not found." }, { status: 404 }); }
