import { and, asc, desc, eq, gte, ilike, inArray, isNull, lte, or, sql } from 'drizzle-orm';

import { db, sql as rawSql } from '../../db/client.js';
import { bookingOrderCounters, bookingOrderItemAttendees, bookingOrderItems, bookingOrders } from '../../db/schema/index.js';
import { events } from '../../db/schema/events.js';
import { attendees } from '../../db/schema/attendees.js';
import { ticketTypes } from '../../db/schema/ticket-types.js';
import { users } from '../../db/schema/users.js';
import { optimisticLockCondition } from '../../lib/optimistic-locking.js';
import type { BookingOrderAttendeesQuery, BookingOrderListItem, BookingOrderListQuery, CreateBookingOrderDTO, UpdateBookingOrderDTO } from './types.js';

type BookingDatabase = {
  select: typeof db.select;
  insert: typeof db.insert;
  update: typeof db.update;
};

// Extended type for functions that need to run raw SQL inside a transaction.
// createBookingOrderRecord receives the Drizzle tx object (typed as any in
// db-retry.ts) which has execute — this type makes the call-site explicit.
type BookingWriteDatabase = BookingDatabase & {
  execute: typeof db.execute;
};

const bookingOrderSelect = {
  id: bookingOrders.id,
  tenantId: bookingOrders.tenantId,
  eventId: bookingOrders.eventId,
  eventDateId: bookingOrders.eventDateId,
  purchaserUserId: bookingOrders.purchaserUserId,
  orderNumber: bookingOrders.orderNumber,
  status: bookingOrders.status,
  currency: bookingOrders.currency,
  subtotalAmount: bookingOrders.subtotalAmount,
  taxAmount: bookingOrders.taxAmount,
  discountAmount: bookingOrders.discountAmount,
  totalAmount: bookingOrders.totalAmount,
  source: bookingOrders.source,
  notes: bookingOrders.notes,
  expiresAt: bookingOrders.expiresAt,
  confirmedAt: bookingOrders.confirmedAt,
  cancelledAt: bookingOrders.cancelledAt,
  cancellationReason: bookingOrders.cancellationReason,
  metadata: bookingOrders.metadata,
  createdByUserId: bookingOrders.createdByUserId,
  updatedByUserId: bookingOrders.updatedByUserId,
  createdAt: bookingOrders.createdAt,
  updatedAt: bookingOrders.updatedAt,
  deletedAt: bookingOrders.deletedAt,
  eventTitle: events.title,
  purchaserFullName: users.fullName,
  purchaserUsername: users.username
} as const;

const bookingOrderItemSelect = {
  id: bookingOrderItems.id,
  tenantId: bookingOrderItems.tenantId,
  bookingOrderId: bookingOrderItems.bookingOrderId,
  ticketTypeId: bookingOrderItems.ticketTypeId,
  quantity: bookingOrderItems.quantity,
  unitPrice: bookingOrderItems.unitPrice,
  subtotalAmount: bookingOrderItems.subtotalAmount,
  taxAmount: bookingOrderItems.taxAmount,
  totalAmount: bookingOrderItems.totalAmount,
  currency: bookingOrderItems.currency,
  ticketNameSnapshot: bookingOrderItems.ticketNameSnapshot,
  ticketSlugSnapshot: bookingOrderItems.ticketSlugSnapshot,
  metadata: bookingOrderItems.metadata,
  createdAt: bookingOrderItems.createdAt,
  updatedAt: bookingOrderItems.updatedAt
} as const;

const bookingOrderAttendeeSelect = {
  id: bookingOrderItemAttendees.id,
  tenantId: bookingOrderItemAttendees.tenantId,
  bookingOrderId: bookingOrderItemAttendees.bookingOrderId,
  bookingOrderItemId: bookingOrderItemAttendees.bookingOrderItemId,
  attendeeId: bookingOrderItemAttendees.attendeeId,
  assignedAt: bookingOrderItemAttendees.assignedAt,
  assignedByUserId: bookingOrderItemAttendees.assignedByUserId,
  createdAt: bookingOrderItemAttendees.createdAt,
  updatedAt: bookingOrderItemAttendees.updatedAt,
  deletedAt: bookingOrderItemAttendees.deletedAt,
  attendeeFullName: attendees.fullName,
  attendeeEmail: attendees.email,
  attendeePhone: attendees.phone,
  attendeeStatus: attendees.status,
  ticketTypeNameSnapshot: bookingOrderItems.ticketNameSnapshot,
  ticketTypeSlugSnapshot: bookingOrderItems.ticketSlugSnapshot
} as const;

function buildOrderWhereClause(tenantId: string, input: BookingOrderListQuery) {
  const conditions = [eq(bookingOrders.tenantId, tenantId), isNull(bookingOrders.deletedAt)];

  if (input.status) {
    conditions.push(eq(bookingOrders.status, input.status));
  }

  if (input.eventId) {
    conditions.push(eq(bookingOrders.eventId, input.eventId));
  }

  if (input.purchaserUserId) {
    conditions.push(eq(bookingOrders.purchaserUserId, input.purchaserUserId));
  }

  if (input.source) {
    conditions.push(eq(bookingOrders.source, input.source));
  }

  if (input.orderNumber) {
    conditions.push(eq(bookingOrders.orderNumber, input.orderNumber.trim().toUpperCase()));
  }

  if (input.createdFrom) {
    conditions.push(gte(bookingOrders.createdAt, new Date(input.createdFrom)));
  }

  if (input.createdTo) {
    conditions.push(lte(bookingOrders.createdAt, new Date(input.createdTo)));
  }

  if (input.search) {
    const search = `%${input.search.trim()}%`;
    conditions.push(
      or(
        ilike(bookingOrders.orderNumber, search),
        ilike(bookingOrders.notes, search),
        ilike(events.title, search),
        ilike(users.fullName, search),
        ilike(users.username, search)
      )!
    );
  }

  if (input.attendeeEmail) {
    conditions.push(
      sql`exists (
        select 1
        from booking_order_item_attendees boia
        join attendees a on a.id = boia.attendee_id and a.deleted_at is null
        where boia.booking_order_id = ${bookingOrders.id}
          and boia.tenant_id = ${tenantId}
          and boia.deleted_at is null
          and a.email = ${input.attendeeEmail}
      )`
    );
  }

  if (input.attendeePhone) {
    conditions.push(
      sql`exists (
        select 1
        from booking_order_item_attendees boia
        join attendees a on a.id = boia.attendee_id and a.deleted_at is null
        where boia.booking_order_id = ${bookingOrders.id}
          and boia.tenant_id = ${tenantId}
          and boia.deleted_at is null
          and a.phone = ${input.attendeePhone.trim()}
      )`
    );
  }

  return and(...conditions);
}

function resolveOrderBy(input: Pick<BookingOrderListQuery, 'sortBy' | 'sortOrder'>) {
  const direction = input.sortOrder === 'asc' ? asc : desc;

  switch (input.sortBy) {
    case 'updatedAt':
      return [direction(bookingOrders.updatedAt), asc(bookingOrders.orderNumber)];
    case 'confirmedAt':
      return [direction(bookingOrders.confirmedAt), asc(bookingOrders.orderNumber)];
    case 'totalAmount':
      return [direction(bookingOrders.totalAmount), asc(bookingOrders.orderNumber)];
    case 'orderNumber':
      return [direction(bookingOrders.orderNumber), asc(bookingOrders.createdAt)];
    case 'createdAt':
    default:
      return [direction(bookingOrders.createdAt), asc(bookingOrders.orderNumber)];
  }
}

function buildOrderItemWhereClause(tenantId: string, orderId: string) {
  return and(eq(bookingOrderItems.tenantId, tenantId), eq(bookingOrderItems.bookingOrderId, orderId));
}

function buildAssignmentWhereClause(tenantId: string, orderId: string) {
  return and(eq(bookingOrderItemAttendees.tenantId, tenantId), eq(bookingOrderItemAttendees.bookingOrderId, orderId), isNull(bookingOrderItemAttendees.deletedAt));
}

export async function findUserById(database: BookingDatabase, userId: string) {
  const [user] = await database
    .select({ id: users.id, fullName: users.fullName, username: users.username })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  return user ?? null;
}

export async function findEventByTenantAndId(database: BookingDatabase, tenantId: string, eventId: string) {
  const [event] = await database
    .select({ id: events.id, tenantId: events.tenantId, title: events.title, slug: events.slug, status: events.status, deletedAt: events.deletedAt })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.tenantId, tenantId), isNull(events.deletedAt)))
    .limit(1);

  return event ?? null;
}

export async function findBookingOrderByTenantAndOrderNumber(database: BookingDatabase, tenantId: string, orderNumber: string) {
  const [order] = await database
    .select(bookingOrderSelect)
    .from(bookingOrders)
    .leftJoin(events, and(eq(events.id, bookingOrders.eventId), eq(events.tenantId, tenantId), isNull(events.deletedAt)))
    .leftJoin(users, eq(users.id, bookingOrders.purchaserUserId))
    .where(and(eq(bookingOrders.tenantId, tenantId), eq(bookingOrders.orderNumber, orderNumber), isNull(bookingOrders.deletedAt)))
    .limit(1);

  return order ?? null;
}

export async function findBookingOrderById(database: BookingDatabase, tenantId: string, orderId: string) {
  const [order] = await database
    .select(bookingOrderSelect)
    .from(bookingOrders)
    .leftJoin(events, and(eq(events.id, bookingOrders.eventId), eq(events.tenantId, tenantId), isNull(events.deletedAt)))
    .leftJoin(users, eq(users.id, bookingOrders.purchaserUserId))
    .where(and(eq(bookingOrders.tenantId, tenantId), eq(bookingOrders.id, orderId), isNull(bookingOrders.deletedAt)))
    .limit(1);

  return order ?? null;
}

export async function listBookingOrdersForTenant(
  database: BookingDatabase,
  tenantId: string,
  input: BookingOrderListQuery,
  pagination: { offset: number; limit: number }
) {
  const whereClause = buildOrderWhereClause(tenantId, input);
  const orderBy = resolveOrderBy(input);

  const [totalRow] = await database
    .select({ total: sql<number>`count(*)` })
    .from(bookingOrders)
    .leftJoin(events, and(eq(events.id, bookingOrders.eventId), eq(events.tenantId, tenantId), isNull(events.deletedAt)))
    .leftJoin(users, eq(users.id, bookingOrders.purchaserUserId))
    .where(whereClause);

  const rows = await database
    .select(bookingOrderSelect)
    .from(bookingOrders)
    .leftJoin(events, and(eq(events.id, bookingOrders.eventId), eq(events.tenantId, tenantId), isNull(events.deletedAt)))
    .leftJoin(users, eq(users.id, bookingOrders.purchaserUserId))
    .where(whereClause)
    .orderBy(...orderBy)
    .limit(pagination.limit)
    .offset(pagination.offset);

  return {
    rows: rows as unknown as BookingOrderListItem[],
    total: Number(totalRow?.total ?? 0)
  };
}

export async function createBookingOrderRecord(
  database: BookingWriteDatabase,
  input: Omit<CreateBookingOrderDTO, 'items'> & {
    tenantId: string;
    orderNumber: string;
    currency: string;
    subtotalAmount: string;
    taxAmount: string;
    totalAmount: string;
    confirmedAt: Date | null;
    createdByUserId: string;
    metadata: Record<string, unknown>;
  }
) {
  // Use Drizzle's sql template (from drizzle-orm) with database.execute() so we can
  // explicitly control which columns are included in the INSERT.
  // Drizzle's .insert() always generates the full column list from the schema (including
  // event_date_id), which causes a 42703 error when the column doesn't exist in the live
  // DB yet (PlanetScale API user is DML-only — DDL requires admin access).
  //
  // Drizzle's sql template handles Date, null, and jsonb correctly via the underlying
  // postgres.js driver — unlike raw postgres.js tagged templates which reject Date objects.
  //
  // Strategy: try with event_date_id first; if the column is missing (42703) retry without.
  const expiresAt = input.expiresAt ? new Date(input.expiresAt).toISOString() : null;
  const confirmedAt = input.confirmedAt ? new Date(input.confirmedAt).toISOString() : null;
  const metadataVal = sql`${JSON.stringify(input.metadata ?? {})}::jsonb`;
  const discountAmount = String(input.discountAmount);

  function mapRow(row: Record<string, unknown>) {
    return {
      id: row.id as string,
      orderNumber: row.order_number as string,
      tenantId: row.tenant_id as string,
      eventId: row.event_id as string,
      purchaserUserId: row.purchaser_user_id as string,
      status: row.status as string,
      currency: row.currency as string,
      subtotalAmount: row.subtotal_amount as string,
      taxAmount: row.tax_amount as string,
      discountAmount: row.discount_amount as string,
      totalAmount: row.total_amount as string,
      source: row.source as string,
      notes: row.notes as string | null,
      expiresAt: row.expires_at as Date | null,
      confirmedAt: row.confirmed_at as Date | null,
      cancelledAt: row.cancelled_at as Date | null,
      cancellationReason: row.cancellation_reason as string | null,
      metadata: row.metadata as Record<string, unknown>,
      createdByUserId: row.created_by_user_id as string | null,
      updatedByUserId: row.updated_by_user_id as string | null,
      createdAt: row.created_at as Date,
      updatedAt: row.updated_at as Date,
      deletedAt: row.deleted_at as Date | null,
    };
  }

  const returning = sql.raw(
    '"id", "order_number", "tenant_id", "event_id", "purchaser_user_id",' +
    '"status", "currency", "subtotal_amount", "tax_amount", "discount_amount",' +
    '"total_amount", "source", "notes", "expires_at", "confirmed_at",' +
    '"cancelled_at", "cancellation_reason", "metadata",' +
    '"created_by_user_id", "updated_by_user_id", "created_at", "updated_at", "deleted_at"'
  );

  try {
    const result = await database.execute(sql`
      INSERT INTO "booking_orders" (
        "tenant_id", "event_id", "event_date_id", "purchaser_user_id",
        "order_number", "status", "currency",
        "subtotal_amount", "tax_amount", "discount_amount", "total_amount",
        "source", "notes", "expires_at", "confirmed_at",
        "cancelled_at", "cancellation_reason", "metadata",
        "created_by_user_id", "updated_by_user_id"
      ) VALUES (
        ${input.tenantId}, ${input.eventId}, ${input.eventDateId ?? null}, ${input.purchaserUserId},
        ${input.orderNumber}, ${input.status}, ${input.currency},
        ${input.subtotalAmount}, ${input.taxAmount}, ${discountAmount}, ${input.totalAmount},
        ${input.source}, ${input.notes ?? null}, ${expiresAt}, ${confirmedAt},
        ${null}, ${null}, ${metadataVal},
        ${input.createdByUserId}, ${input.createdByUserId}
      )
      RETURNING ${returning}
    `);
    const rows = result as unknown as Record<string, unknown>[];
    return rows[0] ? mapRow(rows[0]) : null;
  } catch (err: any) {
    const isUndefinedColumn =
      err?.code === '42703' ||
      (typeof err?.message === 'string' && err.message.includes('event_date_id'));
    if (!isUndefinedColumn) throw err;
    // Column not yet in DB — insert without event_date_id.
    const result = await database.execute(sql`
      INSERT INTO "booking_orders" (
        "tenant_id", "event_id", "purchaser_user_id",
        "order_number", "status", "currency",
        "subtotal_amount", "tax_amount", "discount_amount", "total_amount",
        "source", "notes", "expires_at", "confirmed_at",
        "cancelled_at", "cancellation_reason", "metadata",
        "created_by_user_id", "updated_by_user_id"
      ) VALUES (
        ${input.tenantId}, ${input.eventId}, ${input.purchaserUserId},
        ${input.orderNumber}, ${input.status}, ${input.currency},
        ${input.subtotalAmount}, ${input.taxAmount}, ${discountAmount}, ${input.totalAmount},
        ${input.source}, ${input.notes ?? null}, ${expiresAt}, ${confirmedAt},
        ${null}, ${null}, ${metadataVal},
        ${input.createdByUserId}, ${input.createdByUserId}
      )
      RETURNING ${returning}
    `);
    const rows = result as unknown as Record<string, unknown>[];
    return rows[0] ? mapRow(rows[0]) : null;
  }
}

export async function updateBookingOrderRecord(
  database: BookingDatabase,
  tenantId: string,
  orderNumber: string,
  input: Omit<UpdateBookingOrderDTO, 'discountAmount'> & {
    updatedByUserId: string;
    confirmedAt: Date | null | undefined;
    cancelledAt: Date | null | undefined;
    totalAmount: string;
    subtotalAmount: string;
    taxAmount: string;
    discountAmount: string;
  }
) {
  const [order] = await database
    .update(bookingOrders)
    .set({
      ...(input.status === undefined ? {} : { status: input.status }),
      ...(input.source === undefined ? {} : { source: input.source }),
      ...(input.discountAmount === undefined ? {} : { discountAmount: String(input.discountAmount) }),
      ...(input.expiresAt === undefined ? {} : { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }),
      ...(input.notes === undefined ? {} : { notes: input.notes }),
      ...(input.metadata === undefined ? {} : { metadata: input.metadata }),
      ...(input.cancellationReason === undefined ? {} : { cancellationReason: input.cancellationReason }),
      subtotalAmount: input.subtotalAmount,
      taxAmount: input.taxAmount,
      totalAmount: input.totalAmount,
      confirmedAt: input.confirmedAt,
      cancelledAt: input.cancelledAt,
      updatedByUserId: input.updatedByUserId,
      updatedAt: new Date()
    })
    .where(and(eq(bookingOrders.tenantId, tenantId), eq(bookingOrders.orderNumber, orderNumber), optimisticLockCondition(bookingOrders.updatedAt, input.lastKnownUpdatedAt), isNull(bookingOrders.deletedAt)))
    .returning({
      id: bookingOrders.id,
      orderNumber: bookingOrders.orderNumber,
      tenantId: bookingOrders.tenantId,
      eventId: bookingOrders.eventId,
      purchaserUserId: bookingOrders.purchaserUserId,
      status: bookingOrders.status,
      currency: bookingOrders.currency,
      subtotalAmount: bookingOrders.subtotalAmount,
      taxAmount: bookingOrders.taxAmount,
      discountAmount: bookingOrders.discountAmount,
      totalAmount: bookingOrders.totalAmount,
      source: bookingOrders.source,
      notes: bookingOrders.notes,
      expiresAt: bookingOrders.expiresAt,
      confirmedAt: bookingOrders.confirmedAt,
      cancelledAt: bookingOrders.cancelledAt,
      cancellationReason: bookingOrders.cancellationReason,
      metadata: bookingOrders.metadata,
      createdByUserId: bookingOrders.createdByUserId,
      updatedByUserId: bookingOrders.updatedByUserId,
      createdAt: bookingOrders.createdAt,
      updatedAt: bookingOrders.updatedAt,
      deletedAt: bookingOrders.deletedAt
    });

  return order ?? null;
}

export async function softDeleteBookingOrderRecord(
  database: BookingDatabase,
  tenantId: string,
  orderNumber: string,
  updatedByUserId: string,
  lastKnownUpdatedAt: string,
  cancelledAt: Date | null
) {
  const [order] = await database
    .update(bookingOrders)
    .set({
      updatedByUserId,
      updatedAt: new Date(),
      deletedAt: new Date(),
      cancelledAt: cancelledAt ?? new Date(),
      status: 'cancelled'
    })
    .where(and(eq(bookingOrders.tenantId, tenantId), eq(bookingOrders.orderNumber, orderNumber), optimisticLockCondition(bookingOrders.updatedAt, lastKnownUpdatedAt), isNull(bookingOrders.deletedAt)))
    .returning({
      id: bookingOrders.id,
      orderNumber: bookingOrders.orderNumber,
      tenantId: bookingOrders.tenantId,
      eventId: bookingOrders.eventId,
      purchaserUserId: bookingOrders.purchaserUserId,
      status: bookingOrders.status,
      currency: bookingOrders.currency,
      subtotalAmount: bookingOrders.subtotalAmount,
      taxAmount: bookingOrders.taxAmount,
      discountAmount: bookingOrders.discountAmount,
      totalAmount: bookingOrders.totalAmount,
      source: bookingOrders.source,
      notes: bookingOrders.notes,
      expiresAt: bookingOrders.expiresAt,
      confirmedAt: bookingOrders.confirmedAt,
      cancelledAt: bookingOrders.cancelledAt,
      cancellationReason: bookingOrders.cancellationReason,
      metadata: bookingOrders.metadata,
      createdByUserId: bookingOrders.createdByUserId,
      updatedByUserId: bookingOrders.updatedByUserId,
      createdAt: bookingOrders.createdAt,
      updatedAt: bookingOrders.updatedAt,
      deletedAt: bookingOrders.deletedAt
    });

  return order ?? null;
}

export async function createBookingOrderItemRecords(
  database: BookingDatabase,
  items: Array<{
    tenantId: string;
    bookingOrderId: string;
    ticketTypeId: string;
    quantity: number;
    unitPrice: string;
    subtotalAmount: string;
    taxAmount: string;
    totalAmount: string;
    currency: string;
    ticketNameSnapshot: string;
    ticketSlugSnapshot: string;
    metadata: Record<string, unknown>;
  }>
) {
  if (items.length === 0) {
    return [];
  }

  const rows = await database.insert(bookingOrderItems).values(items).returning(bookingOrderItemSelect);
  return rows;
}

export async function findBookingOrderItemsForOrder(database: BookingDatabase, tenantId: string, orderId: string) {
  const rows = await database
    .select(bookingOrderItemSelect)
    .from(bookingOrderItems)
    .where(buildOrderItemWhereClause(tenantId, orderId))
    .orderBy(asc(bookingOrderItems.createdAt), asc(bookingOrderItems.id));

  return rows;
}

export async function findBookingOrderItemById(database: BookingDatabase, tenantId: string, bookingOrderItemId: string) {
  const [row] = await database
    .select(bookingOrderItemSelect)
    .from(bookingOrderItems)
    .where(and(eq(bookingOrderItems.tenantId, tenantId), eq(bookingOrderItems.id, bookingOrderItemId)))
    .limit(1);

  return row ?? null;
}

export async function createBookingOrderItemAssignmentRecord(
  database: BookingDatabase,
  input: {
    tenantId: string;
    bookingOrderId: string;
    bookingOrderItemId: string;
    attendeeId: string;
    assignedByUserId: string;
  }
) {
  const [assignment] = await database
    .insert(bookingOrderItemAttendees)
    .values({
      tenantId: input.tenantId,
      bookingOrderId: input.bookingOrderId,
      bookingOrderItemId: input.bookingOrderItemId,
      attendeeId: input.attendeeId,
      assignedByUserId: input.assignedByUserId
    })
    .returning({
      id: bookingOrderItemAttendees.id,
      tenantId: bookingOrderItemAttendees.tenantId,
      bookingOrderId: bookingOrderItemAttendees.bookingOrderId,
      bookingOrderItemId: bookingOrderItemAttendees.bookingOrderItemId,
      attendeeId: bookingOrderItemAttendees.attendeeId,
      assignedAt: bookingOrderItemAttendees.assignedAt,
      assignedByUserId: bookingOrderItemAttendees.assignedByUserId,
      createdAt: bookingOrderItemAttendees.createdAt,
      updatedAt: bookingOrderItemAttendees.updatedAt,
      deletedAt: bookingOrderItemAttendees.deletedAt
    });

  return assignment ?? null;
}

export async function softDeleteBookingOrderItemAssignmentRecord(
  database: BookingDatabase,
  tenantId: string,
  attendeeId: string
) {
  const [assignment] = await database
    .update(bookingOrderItemAttendees)
    .set({ updatedAt: new Date(), deletedAt: new Date() })
    .where(and(eq(bookingOrderItemAttendees.tenantId, tenantId), eq(bookingOrderItemAttendees.attendeeId, attendeeId), isNull(bookingOrderItemAttendees.deletedAt)))
    .returning(bookingOrderAttendeeSelect);

  return assignment ?? null;
}

export async function findBookingOrderAttendeesForOrder(database: BookingDatabase, tenantId: string, orderId: string) {
  const rows = await database
    .select(bookingOrderAttendeeSelect)
    .from(bookingOrderItemAttendees)
    .innerJoin(attendees, eq(attendees.id, bookingOrderItemAttendees.attendeeId))
    .innerJoin(bookingOrderItems, eq(bookingOrderItems.id, bookingOrderItemAttendees.bookingOrderItemId))
    .where(buildAssignmentWhereClause(tenantId, orderId))
    .orderBy(asc(bookingOrderItemAttendees.assignedAt), asc(bookingOrderItemAttendees.id));

  return rows;
}

export async function countActiveAssignmentsForItem(database: BookingDatabase, tenantId: string, bookingOrderItemId: string) {
  const [row] = await database
    .select({ total: sql<number>`count(*)` })
    .from(bookingOrderItemAttendees)
    .where(and(eq(bookingOrderItemAttendees.tenantId, tenantId), eq(bookingOrderItemAttendees.bookingOrderItemId, bookingOrderItemId), isNull(bookingOrderItemAttendees.deletedAt)));

  return Number(row?.total ?? 0);
}

export async function countActiveAssignmentsForOrder(database: BookingDatabase, tenantId: string, orderId: string) {
  const [row] = await database
    .select({ total: sql<number>`count(*)` })
    .from(bookingOrderItemAttendees)
    .where(and(eq(bookingOrderItemAttendees.tenantId, tenantId), eq(bookingOrderItemAttendees.bookingOrderId, orderId), isNull(bookingOrderItemAttendees.deletedAt)));

  return Number(row?.total ?? 0);
}

export async function findActiveAssignmentForAttendee(database: BookingDatabase, tenantId: string, attendeeId: string) {
  const [assignment] = await database
    .select(bookingOrderAttendeeSelect)
    .from(bookingOrderItemAttendees)
    .innerJoin(attendees, eq(attendees.id, bookingOrderItemAttendees.attendeeId))
    .innerJoin(bookingOrderItems, eq(bookingOrderItems.id, bookingOrderItemAttendees.bookingOrderItemId))
    .where(and(eq(bookingOrderItemAttendees.tenantId, tenantId), eq(bookingOrderItemAttendees.attendeeId, attendeeId), isNull(bookingOrderItemAttendees.deletedAt)))
    .limit(1);

  return assignment ?? null;
}

export async function findBookingOrderCounterByTenantEventYear(database: BookingDatabase, tenantId: string, eventId: string, year: number) {
  const [row] = await database
    .select({ id: bookingOrderCounters.id, tenantId: bookingOrderCounters.tenantId, eventId: bookingOrderCounters.eventId, year: bookingOrderCounters.year, prefix: bookingOrderCounters.prefix, nextSequence: bookingOrderCounters.nextSequence })
    .from(bookingOrderCounters)
    .where(and(eq(bookingOrderCounters.tenantId, tenantId), eq(bookingOrderCounters.eventId, eventId), eq(bookingOrderCounters.year, year)))
    .limit(1);

  return row ?? null;
}