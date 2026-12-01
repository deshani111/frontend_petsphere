import { NextResponse } from "next/server";
import {
  DatabaseConnectionError,
  registerAccount,
  RegistrationConflictError,
} from "../../../modules/auth/auth.service";
import {
  buildVerificationLink,
  sendVerificationEmail,
} from "../../../modules/auth/email.service";
import { issueEmailVerificationToken } from "../../../modules/auth/verification.service";
import { consumeRateLimit, rateLimitExceeded } from "../../../lib/security-rate-limit";

const roleMap = {
  owner: "pet_owner",
  sitter: "pet_sitter",
  pet_owner: "pet_owner",
  pet_sitter: "pet_sitter",
};

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhoneNumber(phoneNumber) {
  return /^[+0-9()\-\s]{8,20}$/.test(phoneNumber);
}

function isValidPassword(password) {
  return (
    password.length >= 8 &&
    password.length <= 16 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password)
  );
}

function isPasswordSameAsEmail(password, email) {
  return password.trim().toLowerCase() === email;
}

function normalizeRole(role) {
  const normalizedRole = role.toLowerCase();
  return roleMap[normalizedRole] || "";
}

export async function POST(request) {
  const registrationBody = await request.clone().json().catch(() => null);
  const registrationEmail =
    typeof registrationBody?.email === "string"
      ? registrationBody.email.trim().toLowerCase()
      : null;
  const registrationLimit = await consumeRateLimit({
    request,
    scope: "auth.register",
    accountKey: registrationEmail,
    limit: 5,
    windowSeconds: 60 * 60,
  });
  if (!registrationLimit.allowed) {
    return rateLimitExceeded(
      NextResponse.json({ message: "Too many registration attempts. Please try again later." }, { status: 429 }),
      registrationLimit.retryAfterSeconds,
    );
  }
  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Please submit valid registration details." },
      { status: 400 }
    );
  }

  const submittedRole =
    typeof body.role === "string" ? body.role.trim() : "";

  const role = normalizeRole(submittedRole);

  const fullName =
    typeof body.fullName === "string"
      ? body.fullName.trim()
      : "";

  const phoneNumber =
    typeof body.phoneNumber === "string"
      ? body.phoneNumber.trim()
      : "";

  const email =
    typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : "";

  const address =
    typeof body.address === "string"
      ? body.address.trim()
      : "";

  const password =
    typeof body.password === "string"
      ? body.password
      : "";

  const confirmPassword =
    typeof body.confirmPassword === "string"
      ? body.confirmPassword
      : "";


  if (!role) {
    return NextResponse.json(
      { message: "Please select a valid account type." },
      { status: 400 }
    );
  }

  if (
    !fullName ||
    !phoneNumber ||
    !email ||
    !password ||
    !confirmPassword
  ) {
    return NextResponse.json(
      { message: "Please fill in all required fields." },
      { status: 400 }
    );
  }

  if (!address) {
    return NextResponse.json(
      { message: "Please fill in all required fields." },
      { status: 400 }
    );
  }

  if (!isValidEmail(email)) {
    return NextResponse.json(
      { message: "Please provide a valid email address." },
      { status: 400 }
    );
  }

  if (!isValidPhoneNumber(phoneNumber)) {
    return NextResponse.json(
      { message: "Please provide a valid phone number." },
      { status: 400 }
    );
  }

  if (!isValidPassword(password)) {
    return NextResponse.json(
      {
        message:
          "Password must be 8–16 characters and include uppercase, lowercase, and special characters.",
      },
      { status: 400 }
    );
  }

  if (isPasswordSameAsEmail(password, email)) {
    return NextResponse.json(
      { message: "Your password cannot be the same as your email address." },
      { status: 400 }
    );
  }

  if (password !== confirmPassword) {
    return NextResponse.json(
      { message: "Passwords do not match." },
      { status: 400 }
    );
  }


  try {
    const account = await registerAccount({
      role,
      fullName,
      phoneNumber,
      email,
      address,
      password,
    });

    let verificationEmailSent = true;

    try {
      const { token } = await issueEmailVerificationToken(account.id);
      const verificationLink = buildVerificationLink(token);

      await sendVerificationEmail({
        to: account.email,
        recipientName: account.fullName,
        verificationUrl: verificationLink,
      });
    } catch (error) {
      verificationEmailSent = false;
      console.error("Failed to send verification email:", error);
    }

    return NextResponse.json(
      {
        message: verificationEmailSent
          ? "Account created successfully. Please check your email to verify your account."
          : "Account created successfully, but the verification email could not be sent. Please resend it from the login page.",
        verificationEmailSent,
        account,
      },
      {
        status: verificationEmailSent ? 201 : 202,
      }
    );


  } catch (error) {

    if (error instanceof DatabaseConnectionError) {
      return NextResponse.json(
        {
          message: "The database is temporarily unavailable. Please try again in a few moments.",
        },
        {
          status: 503,
        }
      );
    }

    if (error instanceof RegistrationConflictError) {
      return NextResponse.json(
        {
          message: error.message,
        },
        {
          status: 409,
        }
      );
    }

    if (error?.code === "P2002") {
      const conflictingFields = Array.isArray(error.meta?.target)
        ? error.meta.target
        : [String(error.meta?.target || "")];
      const message = conflictingFields.some((field) =>
        String(field).includes("phone_number")
      )
        ? "An account with this phone number already exists."
        : "An account with this email already exists.";

      return NextResponse.json({ message }, { status: 409 });
    }

    console.error("Registration failed:", error);

    return NextResponse.json(
      {
        message: "Could not create account. Please try again.",
      },
      {
        status: 500,
      }
    );
  }
}
