import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { prisma } from "../lib/prisma.js";

const email = "demo.sitter@petsphere.test";
const offerings = [
  { name: "Boarding", price: "8500.00", unit: "night" },
  { name: "Walking", price: "4000.00", unit: "hour" },
  { name: "Grooming", price: "6000.00", unit: "session" },
  { name: "Training", price: "5000.00", unit: "hour" },
];

async function seed() {
  if (process.env.NODE_ENV === "production") throw new Error("This demo seed is intended for development only.");
  const password = randomBytes(18).toString("base64url");
  const passwordHash = await bcrypt.hash(password, 12);
  const result = await prisma.$transaction(async tx => {
    let account = await tx.users.findUnique({ where: { email } });
    const created = !account;
    if (account && (account.first_name !== "Demo" || account.last_name !== "Sitter" || account.role !== "pet_sitter")) {
      throw new Error("The demo email belongs to another account; no changes were made.");
    }
    if (!account) account = await tx.users.create({ data: {
      first_name: "Demo", last_name: "Sitter", email, password_hash: passwordHash,
      role: "pet_sitter", is_verified: true, emailVerified: true,
    } });
    const profile = {
      is_verified: true, is_available: true, boarding_capacity: 4, appointment_capacity: 1,
      professional_title: "Demo sitter · booking tests", service_area: "Colombo",
      address: "Demo location, Colombo, Sri Lanka",
      bio: "DEMO ACCOUNT — Created for testing PetSphere bookings. This is not a real pet-care provider.",
    };
    const sitter = await tx.pet_sitter.upsert({
      where: { user_id: account.user_id }, update: profile,
      create: { user_id: account.user_id, ...profile },
    });
    for (const offering of offerings) {
      let service = await tx.service_type.findFirst({ where: { name: { equals: offering.name, mode: "insensitive" } } });
      if (!service) service = await tx.service_type.create({ data: { name: offering.name } });
      const data = { price: offering.price, pricing_unit: offering.unit, pricing_basis: "booking", duration_minutes: 60, is_active: true };
      await tx.pet_sitter_service.upsert({
        where: { sitter_id_service_type_id: { sitter_id: sitter.sitter_id, service_type_id: service.service_type_id } },
        create: { sitter_id: sitter.sitter_id, service_type_id: service.service_type_id, ...data }, update: data,
      });
    }
    for (let weekday = 0; weekday < 7; weekday++) {
      const hours = { start_time: "08:00", end_time: "20:00", is_available: true };
      await tx.sitter_availability.upsert({
        where: { sitter_id_weekday: { sitter_id: sitter.sitter_id, weekday } },
        create: { sitter_id: sitter.sitter_id, weekday, ...hours }, update: hours,
      });
    }
    return { created, sitterId: String(sitter.sitter_id) };
  }, { timeout: 30000 });
  const check = await prisma.pet_sitter.findUnique({
    where: { sitter_id: BigInt(result.sitterId) },
    select: { is_verified: true, is_available: true, pet_sitter_service: { where: { is_active: true }, select: { service_type_id: true } }, sitter_availability: { where: { is_available: true }, select: { weekday: true } } },
  });
  if (!check?.is_verified || !check.is_available || check.pet_sitter_service.length < 4 || check.sitter_availability.length !== 7) throw new Error("Demo sitter verification failed.");
  console.log(JSON.stringify({ name: "Demo Sitter", email, sitterId: result.sitterId, verified: true, activeServices: check.pet_sitter_service.length, availableDays: check.sitter_availability.length }));
  if (result.created) console.log("Demo login password (generated once): " + password);
  else console.log("Existing demo sitter reused; password unchanged.");
}

seed().catch(error => { console.error("Demo sitter seed failed:", error.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
