import { NextResponse } from "next/server";
import { getCurrentOwnerId, getCurrentSession } from "../../../../lib/session";
import { prisma } from "../../../../lib/prisma";

type OwnerProfilePatch = {
  fullName?: unknown;
  phone?: unknown;
  city?: unknown;
  address?: unknown;
  emergencyContact?: unknown;
  bio?: unknown;
  bookingUpdatesEnabled?: unknown;
  caregiverMessagesEnabled?: unknown;
  newsletterEnabled?: unknown;
};

class OwnerProfileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OwnerProfileValidationError";
  }
}

function optionalString(value: unknown, fieldName: string, maxLength: number) {
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new OwnerProfileValidationError(`${fieldName} must be text.`);
  const cleaned = value.trim();
  if (cleaned.length > maxLength) throw new OwnerProfileValidationError(`${fieldName} must be ${maxLength} characters or fewer.`);
  return cleaned;
}

function optionalBoolean(value: unknown, fieldName: string) {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") throw new OwnerProfileValidationError(`${fieldName} must be on or off.`);
  return value;
}

function parseFullName(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) throw new OwnerProfileValidationError("Please enter your full name.");
  const firstName = parts[0];
  const lastName = parts.slice(1).join(" ");
  if (firstName.length > 100 || lastName.length > 100) {
    throw new OwnerProfileValidationError("Your name is too long.");
  }
  return { first_name: firstName, last_name: lastName };
}

export async function PATCH(request: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ message: "Please log in as a pet owner." }, { status: 401 });
  if (session.role !== "pet_owner") return NextResponse.json({ message: "Owner access is required." }, { status: 403 });

  const ownerId = await getCurrentOwnerId();
  if (!ownerId) return NextResponse.json({ message: "Owner profile was not found." }, { status: 404 });

  try {
    const body = await request.json().catch(() => null) as OwnerProfilePatch | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new OwnerProfileValidationError("Submit valid profile details.");
    }

    const fullName = optionalString(body.fullName, "Full name", 200);
    const phone = optionalString(body.phone, "Phone number", 20);
    const city = optionalString(body.city, "City / Region", 100);
    const address = optionalString(body.address, "Residential address", 255);
    const emergencyContact = optionalString(body.emergencyContact, "Emergency contact", 50);
    const bio = optionalString(body.bio, "About me", 1000);
    const bookingUpdatesEnabled = optionalBoolean(body.bookingUpdatesEnabled, "Booking updates");
    const caregiverMessagesEnabled = optionalBoolean(body.caregiverMessagesEnabled, "Caregiver message notifications");
    const newsletterEnabled = optionalBoolean(body.newsletterEnabled, "Newsletter subscription");

    if (phone && !/^[+0-9()\-\s]{7,20}$/.test(phone)) {
      return NextResponse.json({ message: "Phone number must contain 7 to 20 valid phone characters." }, { status: 400 });
    }

    const nameData = fullName !== undefined ? parseFullName(fullName) : null;
    const userData = nameData || phone !== undefined ? {
      ...(nameData ?? {}),
      ...(phone !== undefined ? { phone_number: phone || null } : {}),
      updated_at: new Date(),
    } : null;
    const ownerData = {
      ...(city !== undefined ? { city: city || null } : {}),
      ...(address !== undefined ? { address: address || null } : {}),
      ...(emergencyContact !== undefined ? { emergency_contact: emergencyContact || null } : {}),
      ...(bio !== undefined ? { bio: bio || null } : {}),
      ...(bookingUpdatesEnabled !== undefined ? { booking_updates_enabled: bookingUpdatesEnabled } : {}),
      ...(caregiverMessagesEnabled !== undefined ? { caregiver_messages_enabled: caregiverMessagesEnabled } : {}),
      ...(newsletterEnabled !== undefined ? { newsletter_enabled: newsletterEnabled } : {}),
    };

    if (!userData && !Object.keys(ownerData).length) {
      return NextResponse.json({ message: "No profile changes were submitted." }, { status: 400 });
    }

    const currentOwner = await prisma.pet_owner.findUnique({
      where: { owner_id: ownerId },
      select: { user_id: true },
    });
    const userId = BigInt(session.sub);
    if (!currentOwner || currentOwner.user_id !== userId) {
      return NextResponse.json({ message: "Owner profile was not found." }, { status: 404 });
    }

    const { user, owner } = await prisma.$transaction(async (tx) => {
      const updatedUser = userData
        ? await tx.users.update({ where: { user_id: userId }, data: userData })
        : await tx.users.findUniqueOrThrow({
            where: { user_id: userId },
            select: { first_name: true, last_name: true, email: true, phone_number: true, emailVerified: true },
          });
      const updatedOwner = await tx.pet_owner.update({
        where: { owner_id: ownerId },
        data: ownerData,
        select: {
          city: true,
          address: true,
          emergency_contact: true,
          bio: true,
          booking_updates_enabled: true,
          caregiver_messages_enabled: true,
          newsletter_enabled: true,
        },
      });
      return { user: updatedUser, owner: updatedOwner };
    });

    return NextResponse.json({
      message: "Profile updated successfully.",
      profile: {
        fullName: `${user.first_name} ${user.last_name}`.trim(),
        email: user.email,
        phone: user.phone_number ?? "",
        city: owner.city ?? "",
        address: owner.address ?? "",
        emergencyContact: owner.emergency_contact ?? "",
        bio: owner.bio ?? "",
        preferences: {
          bookingUpdatesEnabled: owner.booking_updates_enabled,
          caregiverMessagesEnabled: owner.caregiver_messages_enabled,
          newsletterEnabled: owner.newsletter_enabled,
        },
        emailVerified: Boolean(user.emailVerified),
      },
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      return NextResponse.json({ message: "That phone number is already in use." }, { status: 409 });
    }
    if (error instanceof OwnerProfileValidationError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    console.error("Owner profile update failed:", error);
    return NextResponse.json({ message: "Unable to save your profile right now." }, { status: 500 });
  }
}
