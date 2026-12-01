import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { consumeRateLimit, rateLimitExceeded } from "../../../../lib/security-rate-limit";
import {
  buildVerificationLink,
  sendVerificationEmail,
} from "../../../../modules/auth/email.service";
import {
  issueEmailVerificationToken,
  shouldThrottleVerificationResend,
} from "../../../../modules/auth/verification.service";

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function genericResponse() {
  return NextResponse.json(
    {
      message:
        "If an unverified account exists for that email address, a new verification link has been sent.",
    },
    { status: 200 }
  );
}

export async function POST(request) {
  const bodyForLimit = await request.clone().json().catch(() => null);
  const accountKey =
    typeof bodyForLimit?.email === "string"
      ? bodyForLimit.email.trim().toLowerCase()
      : null;
  const limit = await consumeRateLimit({
    request,
    scope: "auth.verification-resend",
    accountKey,
    limit: 5,
    windowSeconds: 15 * 60,
  });
  if (!limit.allowed) {
    return rateLimitExceeded(
      NextResponse.json({ message: "Too many verification requests. Please try again later." }, { status: 429 }),
      limit.retryAfterSeconds,
    );
  }
  let body;

  try {
    body = await request.json();
  } catch {
    return genericResponse();
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!email || !isValidEmail(email)) {
    return genericResponse();
  }

  const user = await prisma.users.findUnique({
    where: {
      email,
    },
    select: {
      user_id: true,
      first_name: true,
      last_name: true,
      email: true,
      emailVerified: true,
    },
  });

  if (!user || user.emailVerified) {
    return genericResponse();
  }

  if (await shouldThrottleVerificationResend(user.user_id)) {
    return genericResponse();
  }

  try {
    const { token } = await issueEmailVerificationToken(user.user_id);
    const verificationLink = buildVerificationLink(token);

    await sendVerificationEmail({
      to: user.email,
      recipientName: `${user.first_name} ${user.last_name}`.trim(),
      verificationUrl: verificationLink,
    });
  } catch (error) {
    console.error("Failed to resend verification email:", error);
    return NextResponse.json(
      {
        message:
          "Unable to send the verification email right now. Please try again later.",
      },
      { status: 502 }
    );
  }

  return genericResponse();
}
