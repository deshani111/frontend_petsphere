import { NextResponse } from "next/server";

export function proxy(request) {
  if (request.nextUrl.pathname.startsWith("/api/") && ["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        const originUrl = new URL(origin);
        const requestUrl = new URL(request.url);
        if (originUrl.protocol !== requestUrl.protocol || originUrl.host !== requestUrl.host) {
          return NextResponse.json({ message: "Invalid request origin." }, { status: 403 });
        }
      } catch {
        return NextResponse.json({ message: "Invalid request origin." }, { status: 403 });
      }
    }
  }

  if (process.env.NODE_ENV !== "development") {
    if (request.nextUrl.pathname === "/admin/dashboard-preview") {
    return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-petsphere-dashboard-preview", "true");

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: "/admin/dashboard-preview",
};
