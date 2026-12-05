import { expect, test } from "@playwright/test";

const services = [
  { id: "1", name: "Pet Boarding", description: "Boarding care", price: "8500.00", unit: "day", basis: "booking", duration: 60, bookable: true, reason: "" },
  { id: "2", name: "Dog Walking", description: "Walking care", price: "4000.00", unit: "session", basis: "booking", duration: 60, bookable: true, reason: "" },
  { id: "3", name: "Pet Sitting", description: "Sitting care", price: "5000.00", unit: "day", basis: "booking", duration: 60, bookable: true, reason: "" },
];

function installBookingRoutes(page, id, initialData, quoteHandler) {
  let data = initialData;
  let version = 0;
  page.route(`**/api/bookings/drafts/${id}`, (route) => {
    if (route.request().method() === "PATCH") {
      data = route.request().postDataJSON().data;
      version += 1;
      return route.fulfill({ json: { data, version } });
    }
    return route.fulfill({ json: { id, data, version, sitterId: "1", bookingId: null } });
  });
  page.route("**/api/bookings/options?*", (route) => route.fulfill({
    json: {
      sitter: { id: "1", name: "Test Sitter" },
      services,
      petPolicy: null,
      availability: { weekly: [], blocked: [] },
    },
  }));
  page.route("**/api/pets", (route) => route.fulfill({
    json: [{ pet_id: "1", pet_name: "Luna", species: "Cat", breed: "Domestic", age: 2, weight_kg: "4", photo: null }],
  }));
  page.route("**/api/bookings/quote", (route) => quoteHandler(route));
  return () => data;
}

test("service changes clear incompatible date state while keeping multi-service booking support", async ({ page }) => {
  const id = "cccccccc-cccc-cccc-cccc-cccccccccccc";
  const readDraft = installBookingRoutes(page, id, {
    serviceIds: ["1"],
    petIds: ["1"],
    startDate: "2027-12-05",
    endDate: "2027-12-08",
    dropOff: "09:00",
    pickUp: "17:00",
    notes: {},
    petNotes: {},
    schedules: {},
  }, (route) => route.fulfill({ status: 400, json: { message: "Choose an appointment date." } }));

  await page.goto(`/design-preview/booking-form?draftId=${id}`);
  const boarding = page.getByRole("button", { name: /Pet Boarding/ });
  await expect(boarding).toHaveAttribute("aria-pressed", "true");
  await boarding.click();
  await page.getByRole("button", { name: /Dog Walking/ }).click();
  await expect.poll(() => readDraft().startDate).toBeNull();
  await expect.poll(() => readDraft().endDate).toBeNull();

  await page.goto(`/design-preview/booking-form/dates?draftId=${id}`);
  await expect(page.getByLabel("Session date")).toHaveCount(1);
  await expect(page.getByLabel("Start date")).toHaveCount(0);
  await expect(page.getByLabel("End date")).toHaveCount(0);

  await page.goto(`/design-preview/booking-form?draftId=${id}`);
  await page.getByRole("button", { name: /Dog Walking/ }).click();
  await page.getByRole("button", { name: /Pet Sitting/ }).click();
  await expect.poll(() => readDraft().serviceIds).toEqual(["3"]);
  await expect.poll(() => readDraft().startDate).toBeNull();
  await page.goto(`/design-preview/booking-form/dates?draftId=${id}`);
  await expect(page.getByLabel("Start date")).toHaveCount(1);
  await expect(page.getByLabel("End date")).toHaveCount(1);
  await expect(page.getByLabel("Session date")).toHaveCount(0);
});

test("booking summary shows the inclusive daily rate and total from the quote", async ({ page }) => {
  const id = "dddddddd-dddd-dddd-dddd-dddddddddddd";
  installBookingRoutes(page, id, {
    serviceIds: ["1"],
    petIds: ["1"],
    startDate: "2027-12-05",
    endDate: "2027-12-08",
    dropOff: "09:00",
    pickUp: "17:00",
    notes: {},
    petNotes: {},
    schedules: {},
  }, (route) => route.fulfill({
    json: {
      lines: [{
        serviceId: "1",
        name: "Pet Boarding",
        price: "8500.00",
        unit: "day",
        basis: "booking",
        quantity: 4,
        petMultiplier: 1,
        total: "34000.00",
        startsAt: "2027-12-05T03:30:00.000Z",
        endsAt: "2027-12-08T11:30:00.000Z",
      }],
      total: "34000.00",
      fee: "0.00",
      currency: "LKR",
    },
  }));

  await page.goto(`/design-preview/booking-form/dates?draftId=${id}`);
  const summary = page.locator("aside.booking-summary");
  await expect(summary.getByText("4 billable days")).toBeVisible();
  await expect(summary.getByText(/Daily rate: Rs\. 8,500\.00/)).toBeVisible();
  await expect(summary.getByText("Rs. 34,000.00").first()).toBeVisible();
});

test("session services have one date and show one session rate", async ({ page }) => {
  const id = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
  installBookingRoutes(page, id, {
    serviceIds: ["2"],
    petIds: ["1"],
    startDate: null,
    endDate: null,
    dropOff: "09:00",
    pickUp: "17:00",
    notes: {},
    petNotes: {},
    schedules: { "2": { date: "2027-12-05", time: "10:00", duration: 60 } },
  }, (route) => route.fulfill({
    json: {
      lines: [{
        serviceId: "2",
        name: "Dog Walking",
        price: "4000.00",
        unit: "session",
        basis: "booking",
        quantity: 1,
        petMultiplier: 1,
        total: "4000.00",
        startsAt: "2027-12-05T04:30:00.000Z",
        endsAt: "2027-12-05T05:30:00.000Z",
      }],
      total: "4000.00",
      fee: "0.00",
      currency: "LKR",
    },
  }));

  await page.goto(`/design-preview/booking-form/dates?draftId=${id}`);
  const summary = page.locator("aside.booking-summary");
  await expect(page.getByLabel("Session date")).toHaveValue("2027-12-05");
  await expect(page.getByLabel("Start date")).toHaveCount(0);
  await expect(page.getByLabel("End date")).toHaveCount(0);
  await expect(summary.getByText("Dog Walking · one session")).toBeVisible();
  await expect(summary.getByText(/Session rate: Rs\. 4,000\.00/)).toBeVisible();
  await expect(summary.getByText("Rs. 4,000.00").first()).toBeVisible();
});
