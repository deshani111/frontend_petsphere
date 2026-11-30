export function isSameOriginRequest(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;

  try {
    const originUrl = new URL(origin);
    const requestUrl = new URL(request.url);
    return originUrl.protocol === requestUrl.protocol
      && originUrl.host === requestUrl.host;
  } catch {
    return false;
  }
}

export function hasSafeOrigin(request) {
  return isSameOriginRequest(request);
}
