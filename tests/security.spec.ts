import { test, expect } from "@playwright/test";

test.describe("PetSphere security regressions", () => {
  test("pet API rejects unauthenticated reads", async ({ request }) => {
    const response = await request.get("/api/pets");
    expect(response.status()).toBe(401);
  });

  test("pet upload rejects unauthenticated requests", async ({ request }) => {
    const response = await request.post("/api/pets/uploads", {
      multipart: {
        file: {
          name: "test.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("not an image"),
        },
      },
    });
    expect(response.status()).toBe(401);
  });

  test("login rejects cross-origin mutations", async ({ request }) => {
    const response = await request.post("/api/auth/login", {
      headers: { origin: "https://attacker.example" },
      data: { email: "test@example.com", password: "Invalid1!" },
    });
    expect(response.status()).toBe(403);
  });

  test("public marketplace listing does not expose owner contact details", async ({ request }) => {
    const listResponse = await request.get("/api/marketplace/ads");
    expect(listResponse.ok()).toBeTruthy();
    const listings = await listResponse.json();

    if (Array.isArray(listings) && listings.length > 0) {
      const detailResponse = await request.get(`/api/marketplace/ads/${listings[0].id}`);
      expect(detailResponse.ok()).toBeTruthy();
      const detail = await detailResponse.json();
      expect(detail.owner).toBeUndefined();
      expect(JSON.stringify(detail)).not.toContain("email");
      expect(JSON.stringify(detail)).not.toContain("phone");
    }
  });

  test("file signature validator rejects mismatched content", async () => {
    const { hasExpectedFileSignature } = await import("../lib/file-security");
    expect(hasExpectedFileSignature("image/png", Buffer.from("not a png"))).toBe(false);
    expect(hasExpectedFileSignature("application/pdf", Buffer.from("not a pdf"))).toBe(false);
  });

  test("CSP and security headers are present", async ({ request }) => {
    const response = await request.get("/");
    const csp = response.headers()["content-security-policy"];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("booking API requires an idempotency key", async ({ request }) => {
    const response = await request.post("/api/bookings", { data: {} });
    expect([400, 401]).toContain(response.status());
  });

  test("invalid session cookies are rejected", async ({ request }) => {
    const response = await request.get("/api/auth/me", {
      headers: { cookie: "petsphere_session=payload.invalid-signature" },
    });
    expect(response.status()).toBe(401);
  });

  test("private medical record endpoint rejects unauthenticated access", async ({ request }) => {
    const response = await request.get("/api/pets/medical-record/1-test.pdf");
    expect([401, 404]).toContain(response.status());
  });

  test("community blog API rejects unauthenticated submission", async ({ request }) => {
    const response = await request.post("/api/blogs", {
      data: { title: "Test", content: "Test content", authorUserId: "999" },
    });
    expect([403, 401]).toContain(response.status());
  });
});
