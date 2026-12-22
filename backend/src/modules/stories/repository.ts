import { and, asc, desc, eq, gt, inArray, isNull, lte, or, sql } from 'drizzle-orm';

import { db } from '../../db/client.js';
import { stories, storyViews, storyReactions, storyReplies } from './schema.js';
import { bookingOrders } from '../../db/schema/booking-orders.js';
import { events } from '../../db/schema/events.js';
import { users } from '../../db/schema/users.js';
import type {
  CreateStoryDTO,
  StoryRecord,
  StoryViewRecord,
  StoryReactionRecord,
  StoryReplyRecord,
  StoryListQuery
} from './types.js';

type DBInstance = typeof db | any;

export async function findStoryById(
  database: DBInstance,
  tenantId: string,
  id: string
) {
  const [story] = await database
    .select()
    .from(stories)
    .where(and(eq(stories.tenantId, tenantId), eq(stories.id, id), isNull(stories.deletedAt)))
    .limit(1);

  return story ?? null;
}

export async function createStoryRecord(
  database: DBInstance,
  input: CreateStoryDTO & { tenantId: string; createdByUserId: string; expiresAt: Date }
) {
  const [story] = await database
    .insert(stories)
    .values({
      tenantId: input.tenantId,
      ownerType: input.ownerType,
      ownerId: input.ownerId,
      eventId: input.eventId ?? null,
      mediaUrl: input.mediaUrl,
      mediaType: input.mediaType ?? 'image',
      caption: input.caption ?? null,
      overlayElements: input.overlayElements ?? null,
      expiresAt: input.expiresAt,
      createdByUserId: input.createdByUserId
    })
    .returning();

  return story ?? null;
}

// Does this user actually hold a paid ticket for this event? This is the gate
// behind attendee story submission. The app filters its event picker client-side,
// which is a convenience, not a control — anyone can POST directly, so ownership
// has to be proven here.
//
// A booking order is the proof of purchase, and `purchaser_user_id` is the only
// link from a ticket back to a user. Refunded/cancelled orders don't count, but
// a partial refund still leaves the buyer with tickets, so it does.
export async function userHasTicketForEvent(
  database: DBInstance,
  userId: string,
  eventId: string
) {
  const [row] = await database
    .select({ id: bookingOrders.id })
    .from(bookingOrders)
    .where(
      and(
        eq(bookingOrders.purchaserUserId, userId),
        eq(bookingOrders.eventId, eventId),
        isNull(bookingOrders.deletedAt),
        inArray(bookingOrders.status, ['confirmed', 'paid', 'completed', 'partially_refunded'])
      )
    )
    .limit(1);

  return Boolean(row);
}

// Resolves an event without a tenant scope — an attendee submitting a story is
// not a member of the organizer's tenant, so the tenant is derived FROM the
// event rather than supplied by the caller.
export async function findPublishedEventById(database: DBInstance, eventId: string) {
  const [event] = await database
    .select({ id: events.id, title: events.title, tenantId: events.tenantId })
    .from(events)
    .where(and(eq(events.id, eventId), isNull(events.deletedAt)))
    .limit(1);

  return event ?? null;
}

// A submitter's own stories, with enough state for the app to show "pending
// review" / "live" without leaking anyone else's submissions.
export async function listStoriesByCreator(
  database: DBInstance,
  userId: string,
  eventId?: string
) {
  const conditions = [
    eq(stories.createdByUserId, userId),
    isNull(stories.deletedAt),
    gt(stories.expiresAt, new Date())
  ];

  if (eventId) {
    conditions.push(eq(stories.eventId, eventId));
  }

  return database
    .select({
      id: stories.id,
      eventId: stories.eventId,
      eventTitle: events.title,
      ownerType: stories.ownerType,
      mediaUrl: stories.mediaUrl,
      mediaType: stories.mediaType,
      caption: stories.caption,
      overlayElements: stories.overlayElements,
      createdAt: stories.createdAt,
      expiresAt: stories.expiresAt
    })
    .from(stories)
    .leftJoin(events, eq(stories.eventId, events.id))
    .where(and(...conditions))
    .orderBy(desc(stories.createdAt));
}

export async function findTenantEventById(
  database: DBInstance,
  tenantId: string,
  eventId: string
) {
  const [event] = await database
    .select({ id: events.id, title: events.title })
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.tenantId, tenantId), isNull(events.deletedAt)))
    .limit(1);

  return event ?? null;
}

// Re-points a story at an event so it surfaces on the consumer story rail, which
// only serves ownerType='event' rows. `expiresAt` is refreshed so an approved
// story gets a full window from the moment it goes live rather than inheriting
// whatever was left of its original 24h.
export async function promoteStoryToEvent(
  database: DBInstance,
  tenantId: string,
  id: string,
  eventId: string,
  expiresAt: Date
) {
  const [story] = await database
    .update(stories)
    .set({
      ownerType: 'event',
      ownerId: eventId,
      eventId,
      expiresAt,
      updatedAt: new Date()
    })
    .where(and(eq(stories.tenantId, tenantId), eq(stories.id, id), isNull(stories.deletedAt)))
    .returning();

  return story ?? null;
}

export async function deleteStoryRecord(
  database: DBInstance,
  tenantId: string,
  id: string
) {
  const [story] = await database
    .update(stories)
    .set({
      deletedAt: new Date()
    })
    .where(and(eq(stories.tenantId, tenantId), eq(stories.id, id), isNull(stories.deletedAt)))
    .returning();

  return story ?? null;
}

export async function listActiveStories(
  database: DBInstance,
  tenantId: string,
  query: StoryListQuery,
  pagination: { offset: number; limit: number }
) {
  const conditions = [
    eq(stories.tenantId, tenantId),
    isNull(stories.deletedAt),
    gt(stories.expiresAt, new Date())
  ];

  if (query.ownerType) {
    conditions.push(eq(stories.ownerType, query.ownerType));
  }

  if (query.ownerId) {
    conditions.push(eq(stories.ownerId, query.ownerId));
  }

  const whereClause = and(...conditions);

  const [totalRow] = await database
    .select({ total: sql<number>`count(*)` })
    .from(stories)
    .where(whereClause);

  const rows = await database
    .select({
      id: stories.id,
      tenantId: stories.tenantId,
      ownerType: stories.ownerType,
      ownerId: stories.ownerId,
      eventId: stories.eventId,
      // The event a submission is destined for — lets the review inbox name the
      // target instead of making the organizer guess it from a picker.
      eventTitle: events.title,
      mediaUrl: stories.mediaUrl,
      mediaType: stories.mediaType,
      caption: stories.caption,
      overlayElements: stories.overlayElements,
      expiresAt: stories.expiresAt,
      createdByUserId: stories.createdByUserId,
      createdAt: stories.createdAt,
      updatedAt: stories.updatedAt,
      creator: {
        username: users.username,
        fullName: users.fullName,
        avatarAssetId: users.avatarAssetId
      }
    })
    .from(stories)
    .leftJoin(users, eq(stories.createdByUserId, users.id))
    .leftJoin(events, eq(stories.eventId, events.id))
    .where(whereClause)
    .orderBy(desc(stories.createdAt))
    .limit(pagination.limit)
    .offset(pagination.offset);

  return {
    rows,
    total: Number(totalRow?.total ?? 0)
  };
}

export async function createStoryViewRecord(
  database: DBInstance,
  storyId: string,
  viewerUserId: string
) {
  const [view] = await database
    .insert(storyViews)
    .values({
      storyId,
      viewerUserId
    })
    .onConflictDoNothing()
    .returning();

  return view ?? null;
}

export async function getStoryViewsCount(
  database: DBInstance,
  storyId: string
) {
  const [row] = await database
    .select({ count: sql<number>`count(*)::int` })
    .from(storyViews)
    .where(eq(storyViews.storyId, storyId));

  return Number(row?.count ?? 0);
}

export async function createStoryReactionRecord(
  database: DBInstance,
  storyId: string,
  userId: string,
  reactionType: string
) {
  const [reaction] = await database
    .insert(storyReactions)
    .values({
      storyId,
      userId,
      reactionType
    })
    .onConflictDoNothing()
    .returning();

  return reaction ?? null;
}

export async function getStoryReactions(
  database: DBInstance,
  storyId: string
) {
  return database
    .select()
    .from(storyReactions)
    .where(eq(storyReactions.storyId, storyId));
}

export async function createStoryReplyRecord(
  database: DBInstance,
  storyId: string,
  senderUserId: string,
  message: string
) {
  const [reply] = await database
    .insert(storyReplies)
    .values({
      storyId,
      senderUserId,
      message
    })
    .returning();

  return reply ?? null;
}

export async function getStoryReplies(
  database: DBInstance,
  storyId: string
) {
  return database
    .select()
    .from(storyReplies)
    .where(and(eq(storyReplies.storyId, storyId), isNull(storyReplies.deletedAt)));
}

export async function cleanupExpiredStories(
  database: DBInstance
) {
  const rows = await database
    .update(stories)
    .set({
      deletedAt: new Date()
    })
    .where(and(lte(stories.expiresAt, new Date()), isNull(stories.deletedAt)))
    .returning({ id: stories.id });

  return rows;
}
