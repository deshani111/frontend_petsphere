import { createHash } from "crypto";
import { prisma } from "./prisma";

export function getTrustedClientIp(request) {
  const trustedProxies = (process.env.TRUSTED_PROXY_IPS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (trustedProxies.length === 0) {
    if (process.env.NODE_ENV === "production") return "unknown";
    return "local-development";
  }

  const remoteAddress = request.headers.get("x-vercel-forwarded-for")
    || request.headers.get("x-real-ip")
    || "unknown";
  if (!trustedProxies.includes(remoteAddress)) return "unknown";

  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded ? forwarded.split(",")[0].trim() : "unknown";
}

function hashKey(value) {
  return createHash("sha256").update(value).digest("hex");
}

export async function consumeRateLimit({ request, scope, accountKey = null, limit, windowSeconds }) {
  const ip = getTrustedClientIp(request);
  const now = new Date();
  const windowStart = new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const expiresAt = new Date(windowStart.getTime() + windowSeconds * 1000 * 2);
  const keys = [`ip:${hashKey(ip)}`];
  if (accountKey) keys.push(`account:${hashKey(accountKey)}`);

  for (const key of keys) {
    const bucket = await prisma.securityRateLimit.upsert({
      where: {
        scope_key_windowStart: { scope, key, windowStart },
      },
      create: { scope, key, windowStart, count: 1, expiresAt },
      update: { count: { increment: 1 } },
      select: { count: true },
    });

    if (bucket.count > limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((windowStart.getTime() + windowSeconds * 1000 - now.getTime()) / 1000)),
      };
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function rateLimitExceeded(responseData, retryAfterSeconds) {
  const response = responseData;
  response.headers.set("Retry-After", String(retryAfterSeconds));
  return response;
}
