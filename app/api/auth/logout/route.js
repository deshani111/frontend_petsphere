import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getCurrentSession } from "../../../../lib/session";
import { SESSION_COOKIE_NAME } from "../../../../modules/auth/auth.service";

export async function POST(request) {
  const session = await getCurrentSession();
  if (session) {
    try {
      await prisma.users.update({
        where: { user_id: BigInt(session.sub) },
        data: { session_version: { increment: 1 } },
      });
    } catch (error) {
      console.error("Could not invalidate the session server-side:", error);
      return NextResponse.json(
        { message: "Could not complete logout securely. Please try again." },
        { status: 503 },
      );
    }
  }

  const response = NextResponse.redirect(new URL("/", request.url), 303);

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });

  return response;
}
