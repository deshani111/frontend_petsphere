import { prisma } from "../../lib/prisma";

function serialize(value) {
  return JSON.parse(JSON.stringify(value, (_, item) =>
    typeof item === "bigint" ? item.toString() : item
  ));
}

export async function getSitterPaymentTransactions(sitterId, { page = 1, range = "30", status = "all" } = {}) {
  const take = 10;
  const since = range === "all" ? null : new Date(Date.now() - Number(range) * 86400000);
  const where = {
    sitter_id: sitterId,
    ...(status !== "all" ? { status: status.toUpperCase() } : {}),
    ...(since ? { created_at: { gte: since } } : {}),
  };
  const [payments, total, groups] = await Promise.all([
    prisma.sitter_earning.findMany({
      where,
      select: {
        earning_id: true,
        created_at: true,
        gross_amount: true,
        commission_amount: true,
        sitter_amount: true,
        earning_adjustment: true,
        status: true,
        payout: { select: { bank_reference: true, status: true } },
        payment: { select: { gateway_payment_id: true } },
        booking: { select: { pet: { select: { pet_name: true } }, service_type: { select: { name: true } } } },
      },
      orderBy: { created_at: "desc" },
      skip: (page - 1) * take,
      take,
    }),
    prisma.sitter_earning.count({ where }),
    prisma.sitter_earning.groupBy({ by: ["status"], where, _sum: { sitter_amount: true, earning_adjustment: true } }),
  ]);
  const transactions = payments.map((payment) => ({
    id: payment.earning_id,
    date: payment.created_at,
    description: `${payment.booking?.service_type?.name || "Pet care"} · ${payment.booking?.pet?.pet_name || "Booking"}`,
    amount: Number(payment.gross_amount),
    fee: Number(payment.commission_amount),
    netAmount: Number(payment.sitter_amount) - Number(payment.earning_adjustment),
    status: payment.status.toLowerCase(),
    reference: payment.payout?.bank_reference || payment.payment.gateway_payment_id || null,
  }));
  const totalFor = (statuses) => groups.filter((group) => statuses.includes(group.status)).reduce((sum, group) => sum + Number(group._sum.sitter_amount || 0) - Number(group._sum.earning_adjustment || 0), 0);
  const successful = totalFor(["PAID"]);
  const pending = totalFor(["PENDING", "AVAILABLE", "ON_HOLD"]);
  return serialize({
    summary: { totalEarnings: successful + pending, pendingPayouts: pending, successfulPayouts: successful },
    transactions,
    pagination: { page, total, pages: Math.max(1, Math.ceil(total / take)) },
  });
}
