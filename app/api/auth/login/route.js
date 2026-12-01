import { NextResponse } from "next/server";
import { hasSafeOrigin } from "../../../../lib/request-security";
import { consumeRateLimit, rateLimitExceeded } from "../../../../lib/security-rate-limit";
import {
  AuthenticationError,
  EmailVerificationRequiredError,
  isAdminRole,
  loginAccount,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "../../../../modules/auth/auth.service";

function getDashboardPath(role) {
  if (isAdminRole(role)) return "/admin/dashboard";
  if (role === "pet_sitter") return "/sitter";
  if (role === "pet_owner") return "/owner/dashboard";
  return "/";
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getSafeNextPath(next) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//")
    ? next
    : null;
}

export async function POST(request) {
  if (!hasSafeOrigin(request)) {
    return NextResponse.json({ message: "Invalid request origin." }, { status: 403 });
  }
  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Please submit valid login details." },
      { status: 400 }
    );
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  const password = typeof body.password === "string" ? body.password : "";
  const rememberMe = body.rememberMe === true;
  const nextPath = getSafeNextPath(body.next);

  const submittedEmailKey = typeof email === "string" ? email : null;
  const loginLimit = await consumeRateLimit({
    request,
    scope: "auth.login",
    accountKey: submittedEmailKey,
    limit: 10,
    windowSeconds: 15 * 60,
  });
  if (!loginLimit.allowed) {
    return rateLimitExceeded(
      NextResponse.json({ message: "Too many login attempts. Please try again later." }, { status: 429 }),
      loginLimit.retryAfterSeconds,
    );
  }

  if (!email || !password) {
    return NextResponse.json(
      { message: "Please enter your email and password." },
      { status: 400 }
    );
  }

  if (!isValidEmail(email)) {
    return NextResponse.json(
      { message: "Please provide a valid email address." },
      { status: 400 }
    );
  }

  try {
    const { account, sessionToken } = await loginAccount({
      email,
      password,
      rememberMe,
    });

    const response = NextResponse.json(
      {
        message: "Logged in successfully.",
        account,
        redirectTo: nextPath || getDashboardPath(account.role),
      },
      { status: 200 }
    );

    const sessionCookie = {
      name: SESSION_COOKIE_NAME,
      value: sessionToken,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    };

    if (rememberMe) {
      sessionCookie.maxAge = SESSION_MAX_AGE_SECONDS;
    }

    response.cookies.set(sessionCookie);

    return response;
  } catch (error) {
    if (error instanceof EmailVerificationRequiredError) {
      return NextResponse.json(
        { message: error.message },
        { status: 403 }
      );
    }

    if (error instanceof AuthenticationError) {
      return NextResponse.json(
        { message: "Invalid email or password." },
        { status: 401 }
      );
    }

    console.error("Login failed:", error);

    return NextResponse.json(
      { message: "Could not log in. Please try again." },
      { status: 500 }
    );
  }
}
