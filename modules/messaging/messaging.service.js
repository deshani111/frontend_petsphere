import { prisma } from "../../lib/prisma";
import { BookingError,identifier } from "../bookings/booking-rules.mjs";

function serialize(value) {
  return JSON.parse(JSON.stringify(value, (_, item) =>
    typeof item === "bigint" ? item.toString() : item
  ));
}

function validMessage(value) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 2000;
}

async function parseUserId(value) {
  return typeof value === "string" && /^\d+$/.test(value) ? BigInt(value) : null;
}

async function canSitterContact(sitter, userId) {
  const [existingMessage, booking] = await Promise.all([
    prisma.message.findFirst({
      where: {
        OR: [
          { sender_id: sitter.user_id, receiver_id: userId },
          { sender_id: userId, receiver_id: sitter.user_id },
        ],
      },
      select: { message_id: true },
    }),
    prisma.booking.findFirst({
      where: { sitter_id: sitter.sitter_id, pet_owner: { user_id: userId } },
      select: { booking_id: true },
    }),
  ]);
  return Boolean(existingMessage || booking);
}

export async function getSitterConversations(sitter) {
  const [messages, bookings] = await Promise.all([
    prisma.message.findMany({
      where: { OR: [{ sender_id: sitter.user_id }, { receiver_id: sitter.user_id }] },
      include: {
        users_message_sender_idTousers: { select: { user_id: true, first_name: true, last_name: true } },
        users_message_receiver_idTousers: { select: { user_id: true, first_name: true, last_name: true } },
      },
      orderBy: { sent_date: "desc" },
    }),
    prisma.booking.findMany({
      where: { sitter_id: sitter.sitter_id },
      select: { pet_owner: { select: { users: { select: { user_id: true, first_name: true, last_name: true } } } } },
    }),
  ]);

  const seen = new Set();
  const conversations = [];
  for (const message of messages) {
    const other = message.sender_id === sitter.user_id
      ? message.users_message_receiver_idTousers
      : message.users_message_sender_idTousers;
    const otherId = other.user_id.toString();
    if (seen.has(otherId)) continue;
    seen.add(otherId);
    conversations.push({
      userId: otherId,
      name: `${other.first_name} ${other.last_name}`.trim(),
      preview: message.message_text,
      sentAt: message.sent_date,
      unread: messages.filter((item) => item.sender_id === other.user_id && item.receiver_id === sitter.user_id && !item.is_read).length,
    });
  }

  const contacts = [];
  for (const booking of bookings) {
    const user = booking.pet_owner.users;
    if (!seen.has(user.user_id.toString())) {
      contacts.push({ userId: user.user_id.toString(), name: `${user.first_name} ${user.last_name}`.trim() });
    }
  }

  return serialize({ conversations, contacts });
}

export async function getSitterConversation(sitter, recipientValue) {
  const userId = await parseUserId(recipientValue);
  if (!userId) return { error: "Invalid conversation recipient.", status: 400 };
  if (!(await canSitterContact(sitter, userId))) return { error: "This conversation is unavailable.", status: 403 };

  const messages = await prisma.message.findMany({
    where: {
      OR: [
        { sender_id: sitter.user_id, receiver_id: userId },
        { sender_id: userId, receiver_id: sitter.user_id },
      ],
    },
    orderBy: { sent_date: "asc" },
  });
  await prisma.message.updateMany({
    where: { sender_id: userId, receiver_id: sitter.user_id, is_read: false },
    data: { is_read: true },
  });
  return { messages: serialize(messages) };
}

export async function sendSitterMessage(sitter, recipientValue, text) {
  const userId = await parseUserId(recipientValue);
  if (!userId) return { error: "Invalid conversation recipient.", status: 400 };
  if (!validMessage(text)) return { error: "Message must be between 1 and 2,000 characters.", status: 400 };
  if (!(await canSitterContact(sitter, userId))) return { error: "You can only message pet owners connected to your bookings.", status: 403 };

  const message = await prisma.$transaction(async (tx) => {
    const owner = await tx.pet_owner.findUnique({
      where: { user_id: userId },
      select: { caregiver_messages_enabled: true },
    });
    const createdMessage = await tx.message.create({
      data: { sender_id: sitter.user_id, receiver_id: userId, message_text: text.trim() },
    });
    if (owner?.caregiver_messages_enabled) {
      await tx.notification.create({
        data: {
          user_id: userId,
          type: "caregiver_message",
          message: "You received a message from your caregiver.",
        },
      });
    }
    return createdMessage;
  });
  return { message: serialize(message) };
}

// Unified inbox: booking threads and existing direct messages share the message table.
export async function inboxActor() {
  const { getCurrentSession } = await import("../../lib/session");
  const session = await getCurrentSession();
  if (!session || !["pet_owner", "pet_sitter"].includes(session.role)) throw new BookingError("Sign in to view messages.", 401);
  return { userId: identifier(session.sub), role: session.role };
}
const personSelect = { user_id: true, first_name: true, last_name: true, role: true, pet_sitter: { select: { profile_image: true } } };
const person = user => ({ userId: String(user.user_id), name: `${user.first_name} ${user.last_name}`.trim(), role: user.role === "pet_sitter" ? "Sitter" : "Owner", photo: user.pet_sitter?.profile_image ?? null });
const formattedMessage = (row, actor) => ({ id: String(row.message_id), text: row.message_text, mine: row.sender_id === actor.userId, seen: row.is_read, sentAt: row.sent_date });
export async function getMessagesInbox(actor) {
  const scoped = actor.role === "pet_owner" ? { pet_owner: { user_id: actor.userId } } : { pet_sitter: { user_id: actor.userId } };
  const [bookings, groups, unread] = await Promise.all([
    prisma.booking.findMany({ where: { ...scoped, sitter_id: { not: null } }, select: {
      booking_id: true, status: true, created_at: true,
      pet_sitter: { select: { users: { select: personSelect } } }, pet_owner: { select: { users: { select: personSelect } } },
      messages: { orderBy: { message_id: "desc" }, take: 1, select: { message_text: true, sent_date: true } },
      _count: { select: { messages: { where: { receiver_id: actor.userId, is_read: false } } } },
    } }),
    prisma.message.groupBy({ by: ["sender_id", "receiver_id"], where: { booking_id: null, OR: [{ sender_id: actor.userId }, { receiver_id: actor.userId }] }, _max: { message_id: true } }),
    prisma.message.groupBy({ by: ["sender_id"], where: { booking_id: null, receiver_id: actor.userId, is_read: false }, _count: { _all: true } }),
  ]);
  const latest = new Map();
  for (const group of groups) {
    const other = String(group.sender_id === actor.userId ? group.receiver_id : group.sender_id);
    const id = group._max.message_id;
    if (id && (!latest.has(other) || latest.get(other) < id)) latest.set(other, id);
  }
  const direct = latest.size ? await prisma.message.findMany({ where: { message_id: { in: [...latest.values()] } }, select: { sender_id: true, message_text: true, sent_date: true, users_message_sender_idTousers: { select: personSelect }, users_message_receiver_idTousers: { select: personSelect } } }) : [];
  const conversations = bookings.map(booking => {
    const other = actor.role === "pet_owner" ? booking.pet_sitter.users : booking.pet_owner.users;
    return { id: "booking:" + booking.booking_id, bookingId: String(booking.booking_id), ...person(other), bookingStatus: booking.status, preview: booking.messages[0]?.message_text ?? "Start a conversation about this booking", sentAt: booking.messages[0]?.sent_date ?? booking.created_at, unread: booking._count.messages };
  });
  for (const row of direct) {
    const other = row.sender_id === actor.userId ? row.users_message_receiver_idTousers : row.users_message_sender_idTousers;
    if (other.role !== (actor.role === "pet_owner" ? "pet_sitter" : "pet_owner")) continue;
    conversations.push({ id: "user:" + other.user_id, bookingId: null, ...person(other), bookingStatus: null, preview: row.message_text, sentAt: row.sent_date, unread: unread.find(group => group.sender_id === other.user_id)?._count._all ?? 0 });
  }
  return serialize({ conversations: conversations.sort((a,b) => +new Date(b.sentAt) - +new Date(a.sentAt)) });
}
async function directActor(actor, value) {
  const recipientId = identifier(value);
  const recipient = await prisma.users.findUnique({ where: { user_id: recipientId }, select: { role: true } });
  if (!recipient || recipient.role !== (actor.role === "pet_owner" ? "pet_sitter" : "pet_owner")) throw new BookingError("Conversation not found.", 404);
  const [existing, booking] = await Promise.all([
    prisma.message.findFirst({ where: { booking_id: null, OR: [{ sender_id: actor.userId, receiver_id: recipientId }, { sender_id: recipientId, receiver_id: actor.userId }] }, select: { message_id: true } }),
    prisma.booking.findFirst({ where: { pet_owner: { user_id: actor.role === "pet_owner" ? actor.userId : recipientId }, pet_sitter: { user_id: actor.role === "pet_sitter" ? actor.userId : recipientId } }, select: { booking_id: true } }),
  ]);
  if (!existing && !booking) throw new BookingError("Conversation not found.", 404);
  return recipientId;
}
export async function readDirectMessages(actor, userId, before) {
  const other = await directActor(actor, userId);
  const rows = await prisma.message.findMany({ where: { booking_id: null, ...(before ? { message_id: { lt: identifier(before) } } : {}), OR: [{ sender_id: actor.userId, receiver_id: other }, { sender_id: other, receiver_id: actor.userId }] }, orderBy: { message_id: "desc" }, take: 41 });
  return serialize({ messages: rows.slice(0,40).reverse().map(row => formattedMessage(row,actor)), before: rows.length > 40 ? String(rows[39].message_id) : null });
}
export async function sendDirectMessage(actor, userId, text) {
  const other = await directActor(actor,userId);
  if (!validMessage(text)) throw new BookingError("Enter a message up to 2,000 characters.");
  const row = await prisma.message.create({ data: { sender_id: actor.userId, receiver_id: other, message_text: text.trim() } });
  return serialize(formattedMessage(row,actor));
}
export async function markDirectRead(actor,userId,through) {
  const other = await directActor(actor,userId);
  await prisma.message.updateMany({ where: { booking_id: null, sender_id: other, receiver_id: actor.userId, message_id: { lte: identifier(through) }, is_read: false }, data: { is_read: true } });
}
