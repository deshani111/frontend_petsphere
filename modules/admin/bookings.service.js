import { prisma } from "../../lib/prisma";

const BOOKING_STATUSES = new Set([
  "pending",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "rejected",
]);
const FILTER_STATUSES = new Set([
  "all",
  "pending",
  "active",
  "completed",
  "cancelled",
  "rejected",
]);

function isDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function makeSearchFilter(value) {
  if (!value) return undefined;
  const contains = { contains: value, mode: "insensitive" };
  const nameFilters = [
    { full_name: contains },
    { first_name: contains },
    { last_name: contains },
    { email: contains },
  ];
  const filters = [
    { pet: { pet_name: contains } },
    { pet_owner: { users: { OR: nameFilters } } },
    { service_type: { name: contains } },
    { booking_services: { some: { service_name: contains } } },
    { pet_sitter: { users: { OR: nameFilters } } },
  ];

  const referenceMatch = value.match(/^(?:BK[-\s]*)?(\d+)$/i);
  if (referenceMatch && referenceMatch[1].length <= 19) {
    const bookingId = BigInt(referenceMatch[1]);
    if (bookingId <= 9223372036854775807n) {
      filters.push({ booking_id: bookingId });
    }
  }

  return filters;
}

export async function listAdminBookings({
  page = 1,
  pageSize = 8,
  status = "all",
  search = "",
  from = "",
  to = "",
} = {}) {
  if (!FILTER_STATUSES.has(status)) {
    throw new Error("Invalid booking status filter.");
  }

  if ((from || to) && (!isDateOnly(from) || !isDateOnly(to) || from >= to)) {
    throw new Error("Invalid booking date range.");
  }

  const currentPage = Math.max(1, Number(page) || 1);
  const size = Math.min(50, Math.max(1, Number(pageSize) || 8));
  const where = {};

  if (status === "active") {
    where.status = { in: ["confirmed", "in_progress"] };
  } else if (status !== "all") {
    where.status = status;
  }

  if (from && to) {
    where.start_date = {
      gte: new Date(`${from}T00:00:00.000Z`),
      lt: new Date(`${to}T00:00:00.000Z`),
    };
  }

  const searchFilters = makeSearchFilter(String(search).trim().slice(0, 100));
  if (searchFilters) where.OR = searchFilters;

  const [total, rows, groups] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      orderBy: [{ booking_date: "desc" }, { booking_id: "desc" }],
      skip: (currentPage - 1) * size,
      take: size,
      select: {
        booking_id: true,
        status: true,
        start_date: true,
        end_date: true,
        total_amount: true,
        booking_date: true,
        notes: true,
        pet: { select: { pet_name: true } },
        booking_pets: { select: { pet: { select: { pet_name: true } } } },
        booking_services: { select: { service_name: true } },
        service_type: { select: { name: true } },
        pet_owner: {
          select: {
            users: { select: { first_name: true, last_name: true, email: true } },
          },
        },
        pet_sitter: {
          select: {
            users: { select: { first_name: true, last_name: true, email: true } },
          },
        },
      },
    }),
    prisma.booking.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
  ]);

  const statusCounts = groups.reduce((counts, group) => {
    counts[group.status] = group._count._all;
    return counts;
  }, {});
  const totalBookings = Object.values(statusCounts).reduce((sum, count) => sum + count, 0);

  return {
    bookings: rows.map((row) => {
      const id = row.booking_id.toString();
      const owner = row.pet_owner.users;
      const sitter = row.pet_sitter?.users;
      const pets = row.booking_pets.map((item) => item.pet.pet_name);
      const services = row.booking_services.map((item) => item.service_name);

      return {
        id,
        reference: `BK-${id}`,
        status: BOOKING_STATUSES.has(row.status) ? row.status : "unknown",
        startDate: row.start_date?.toISOString() || null,
        endDate: row.end_date?.toISOString() || null,
        amount: row.total_amount?.toString() ?? null,
        createdAt: row.booking_date.toISOString(),
        notes: row.notes || "",
        pets: pets.length ? pets : [row.pet.pet_name],
        services: services.length ? services : [row.service_type?.name || "Pet care"],
        owner: {
          name: `${owner.first_name} ${owner.last_name}`.trim(),
          email: owner.email,
        },
        sitter: sitter
          ? { name: `${sitter.first_name} ${sitter.last_name}`.trim(), email: sitter.email }
          : null,
      };
    }),
    total,
    page: currentPage,
    pageSize: size,
    pageCount: Math.max(1, Math.ceil(total / size)),
    summary: {
      total: totalBookings,
      pending: statusCounts.pending || 0,
      active: (statusCounts.confirmed || 0) + (statusCounts.in_progress || 0),
      completed: statusCounts.completed || 0,
      statuses: statusCounts,
    },
  };
}
