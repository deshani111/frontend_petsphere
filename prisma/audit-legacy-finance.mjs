import { prisma } from '../lib/prisma.js';
try {
  const missing = await prisma.payment.count({ where: { status: 'completed', verified_at: { not: null }, booking: { sitter_id: { not: null } }, earnings: null } });
  const legacyComplete = await prisma.booking.count({ where: { status: 'completed', completed_at: null } });
  console.log({ verifiedPaymentsWithoutEarnings: missing, completedBookingsWithoutCompletionTimestamp: legacyComplete });
} finally { await prisma.$disconnect(); }
