import { randomUUID } from 'node:crypto';

import { db } from '../../db/client.js';
import { forbidden, notFound, badRequest, conflict } from '../../lib/errors.js';
import { buildPaginationMeta, parsePagination } from '../../lib/pagination.js';
import { r2Client } from '../../lib/r2.js';
import { uploadImageAsset } from '../assets/service.js';
import { cloudflareCdnService } from '../media/cloudflare-cdn.service.js';
import {
  createStoryRecord,
  deleteStoryRecord,
  findStoryById,
  findPublishedEventById,
  findTenantEventById,
  listStoriesByCreator,
  userHasTicketForEvent,
  promoteStoryToEvent,
  listActiveStories,
  createStoryViewRecord,
  getStoryViewsCount,
  createStoryReactionRecord,
  getStoryReactions,
  createStoryReplyRecord,
  getStoryReplies,
  cleanupExpiredStories
} from './repository.js';
import { STORY_VIDEO_MIME_EXT } from './validation.js';
import type {
  CreateStoryDTO,
  PromoteStoryDTO,
  SubmitStoryDTO,
  StoryUploadUrlDTO,
  StoryReplyDTO,
  StoryReactionDTO,
  StoryListQuery,
  StoryItem
} from './types.js';
import { createInAppNotification } from '../notifications/service.js';
import { users } from '../../db/schema/users.js';
import { and, eq, inArray, sql, isNull } from 'drizzle-orm';
import { storyViews, storyReactions, storyReplies } from './schema.js';

const STORY_TTL_MS = 24 * 60 * 60 * 1000;

// Video is stored as-uploaded (no server-side transcode). It never passes
// through the API body — see `createStoryUploadTarget` — so this cap is enforced
// after the fact against what actually landed in R2.
const MAX_VIDEO_BYTES = 60 * 1024 * 1024;

export async function postStory(
  tenantId: string,
  createdByUserId: string,
  input: CreateStoryDTO
) {
  // Story expires in exactly 24 hours
  const expiresAt = new Date(Date.now() + STORY_TTL_MS);

  const story = await createStoryRecord(db, {
    ...input,
    // Keep event_id truthful for organizer-posted stories too: when a story is
    // live on an event, ownerId already IS the event.
    eventId: input.eventId ?? (input.ownerType === 'event' ? input.ownerId : null),
    tenantId,
    createdByUserId,
    expiresAt
  });

  return story;
}

// Where a given user's video for a given event is allowed to live. The key is
// derived server-side and re-derived on submit, so a client can't hand back a
// key pointing at somebody else's object.
function storyVideoPrefix(tenantId: string, userId: string) {
  return `tenants/${tenantId}/stories/${userId}/`;
}

/**
 * Issue a direct-to-R2 upload slot for a story video.
 *
 * Ticket-gated exactly like submission — otherwise this would be an open
 * write handle to our bucket for any authenticated user.
 */
export async function createStoryUploadTarget(
  userId: string,
  input: StoryUploadUrlDTO
) {
  const event = await findPublishedEventById(db, input.eventId);
  if (!event) {
    throw notFound('Event not found');
  }

  const hasTicket = await userHasTicketForEvent(db, userId, input.eventId);
  if (!hasTicket) {
    throw forbidden('You need a ticket for this event to post a story');
  }

  const ext = STORY_VIDEO_MIME_EXT[input.mimeType];
  if (!ext) {
    throw badRequest('Unsupported video format. Use MP4, MOV or WebM.');
  }

  const key = `${storyVideoPrefix(event.tenantId, userId)}${randomUUID()}.${ext}`;
  const uploadUrl = await r2Client.generatePresignedUploadUrl(key, input.mimeType, 600);

  return { uploadUrl, key, mimeType: input.mimeType };
}

/**
 * Attendee story submission from the app.
 *
 * Lands as ownerType='user' — pending. It only reaches the public rail once an
 * organizer promotes it (see `promoteStory`), which is the whole point of the
 * review step. The caller never gets to pick ownerType, so there's no way to
 * self-publish.
 */
export async function submitStoryFromApp(
  userId: string,
  input: SubmitStoryDTO
) {
  const event = await findPublishedEventById(db, input.eventId);
  if (!event) {
    throw notFound('Event not found');
  }

  // The gate. The app hides events you have no ticket for, but that's cosmetic —
  // this is what actually enforces it.
  const hasTicket = await userHasTicketForEvent(db, userId, input.eventId);
  if (!hasTicket) {
    throw forbidden('You need a ticket for this event to post a story');
  }

  let mediaUrl: string;

  if (input.mediaType === 'video') {
    const key = input.mediaKey!;

    // Only accept a key we would have issued to THIS user for THIS tenant.
    // Without this check a caller could submit any object key in the bucket
    // and publish someone else's media as their story.
    if (!key.startsWith(storyVideoPrefix(event.tenantId, userId))) {
      throw forbidden('That upload does not belong to you');
    }

    // The presigned PUT happens outside our request, so confirm it actually
    // landed rather than trusting the client's word for it.
    let head: { size: number; mimeType: string };
    try {
      head = await r2Client.headObject(key);
    } catch {
      throw badRequest('Your video upload did not complete. Please try again.');
    }

    if (head.size > MAX_VIDEO_BYTES) {
      // Don't leave the oversized object sitting in the bucket.
      await r2Client.deleteObject(key).catch(() => {});
      throw badRequest('Video is too large (max 60MB). Try a shorter clip.');
    }

    mediaUrl = cloudflareCdnService.buildPublicUrl(key);
  } else {
    // Images go through the normal sharp pipeline (auto-orient, bound, WebP).
    const asset = await uploadImageAsset(event.tenantId, userId, {
      image: input.media!,
      role: 'gallery'
    });
    mediaUrl = asset.url;
  }

  const story = await createStoryRecord(db, {
    tenantId: event.tenantId,
    ownerType: 'user',
    ownerId: userId,
    eventId: input.eventId,
    mediaUrl,
    mediaType: input.mediaType ?? 'image',
    caption: input.caption,
    // Only video carries layers; an image is already flattened by the editor.
    overlayElements:
      input.mediaType === 'video' && input.overlayElements?.length
        ? input.overlayElements
        : null,
    createdByUserId: userId,
    expiresAt: new Date(Date.now() + STORY_TTL_MS)
  } as any);

  if (!story) {
    throw conflict('Unable to submit your story');
  }

  return { ...story, eventTitle: event.title };
}

/** A submitter's own stories, so the app can show real pending/live state. */
export async function getMyStories(userId: string, eventId?: string) {
  const rows = await listStoriesByCreator(db, userId, eventId);
  return rows.map((row: any) => ({
    ...row,
    // ownerType is the approval model: 'user' = awaiting the organizer.
    status: row.ownerType === 'event' ? 'live' : 'pending'
  }));
}

export async function getStories(
  tenantId: string,
  query: StoryListQuery
) {
  const pagination = parsePagination(query);
  const { rows, total } = await listActiveStories(db, tenantId, query, pagination);

  const storyIds = rows.map((r: any) => r.id);

  // Batch query views counts
  const viewsCounts = storyIds.length > 0 ? await db
    .select({
      storyId: storyViews.storyId,
      count: sql<number>`count(*)::int`
    })
    .from(storyViews)
    .where(inArray(storyViews.storyId, storyIds))
    .groupBy(storyViews.storyId) : [];

  const viewsCountMap = new Map(viewsCounts.map((v) => [v.storyId, v.count]));

  // Batch query reactions
  const reactions = storyIds.length > 0 ? await db
    .select()
    .from(storyReactions)
    .where(inArray(storyReactions.storyId, storyIds)) : [];

  const reactionsMap = new Map<string, any[]>();
  for (const r of reactions) {
    const arr = reactionsMap.get(r.storyId) || [];
    arr.push(r);
    reactionsMap.set(r.storyId, arr);
  }

  // Batch query replies
  const replies = storyIds.length > 0 ? await db
    .select()
    .from(storyReplies)
    .where(and(inArray(storyReplies.storyId, storyIds), isNull(storyReplies.deletedAt))) : [];

  const repliesMap = new Map<string, any[]>();
  for (const r of replies) {
    const arr = repliesMap.get(r.storyId) || [];
    arr.push(r);
    repliesMap.set(r.storyId, arr);
  }

  const items = rows.map((row: any) => ({
    ...row,
    viewsCount: viewsCountMap.get(row.id) || 0,
    reactions: reactionsMap.get(row.id) || [],
    replies: repliesMap.get(row.id) || []
  }));

  return {
    items: items as StoryItem[],
    meta: buildPaginationMeta({ page: pagination.page, limit: pagination.limit, total })
  };
}

export async function getStoryDetails(
  tenantId: string,
  id: string,
  userId: string
): Promise<StoryItem> {
  const story = await findStoryById(db, tenantId, id);
  if (!story) {
    throw notFound('Story not found');
  }

  // Fetch creator info
  const [creator] = await db
    .select({
      username: users.username,
      fullName: users.fullName,
      avatarAssetId: users.avatarAssetId
    })
    .from(users)
    .where(eq(users.id, story.createdByUserId ?? ''))
    .limit(1);

  const viewsCount = await getStoryViewsCount(db, story.id);
  const reactions = await getStoryReactions(db, story.id);
  const replies = await getStoryReplies(db, story.id);

  return {
    ...story,
    creator: creator ?? { username: 'unknown', fullName: 'Unknown User', avatarAssetId: null },
    viewsCount,
    reactions,
    replies
  };
}

export async function viewStory(
  tenantId: string,
  id: string,
  viewerUserId: string
) {
  const story = await findStoryById(db, tenantId, id);
  if (!story) {
    throw notFound('Story not found');
  }

  const view = await createStoryViewRecord(db, id, viewerUserId);
  return view;
}

export async function reactToStory(
  tenantId: string,
  id: string,
  userId: string,
  input: StoryReactionDTO
) {
  const story = await findStoryById(db, tenantId, id);
  if (!story) {
    throw notFound('Story not found');
  }

  const reaction = await createStoryReactionRecord(db, id, userId, input.reactionType);
  return reaction;
}

export async function replyToStory(
  tenantId: string,
  id: string,
  senderUserId: string,
  input: StoryReplyDTO
) {
  const story = await findStoryById(db, tenantId, id);
  if (!story) {
    throw notFound('Story not found');
  }

  return db.transaction(async (tx) => {
    const reply = await createStoryReplyRecord(tx, id, senderUserId, input.message);
    if (!reply) {
      throw conflict('Unable to send story reply');
    }

    // Fetch sender info for notification message
    const [sender] = await tx
      .select({ username: users.username })
      .from(users)
      .where(eq(users.id, senderUserId))
      .limit(1);

    // Auto-generate notification: story reply received (if sender is not story owner)
    if (story.createdByUserId && story.createdByUserId !== senderUserId) {
      await createInAppNotification({
        tenantId,
        userId: story.createdByUserId,
        title: 'New Story Reply',
        message: `${sender?.username ?? 'Someone'} replied to your story: "${input.message}"`,
        type: 'story_reply_received',
        entityType: 'story',
        entityId: story.id,
        metadata: { replyId: reply.id, message: input.message }
      });
    }

    return reply;
  });
}

// "Add to app": re-points an attendee/organizer submission at the event so it
// joins the public story rail. The consumer feed only serves ownerType='event',
// so this flip is what makes an approved story visible in the app.
export async function promoteStory(
  tenantId: string,
  id: string,
  input: PromoteStoryDTO
) {
  const story = await findStoryById(db, tenantId, id);
  if (!story) {
    throw notFound('Story not found');
  }

  if (story.ownerType === 'event' && story.ownerId === input.eventId) {
    throw badRequest('Story is already live on this event');
  }

  const event = await findTenantEventById(db, tenantId, input.eventId);
  if (!event) {
    throw notFound('Event not found');
  }

  const promoted = await promoteStoryToEvent(
    db,
    tenantId,
    id,
    input.eventId,
    new Date(Date.now() + STORY_TTL_MS)
  );

  if (!promoted) {
    throw conflict('Unable to add this story to the event');
  }

  return promoted;
}

export async function deleteStory(
  tenantId: string,
  id: string,
  actorUserId: string,
  canModerate = false
) {
  const story = await findStoryById(db, tenantId, id);
  if (!story) {
    throw notFound('Story not found');
  }

  // Authors can always remove their own story; event managers can take down any
  // story in their tenant (needed for moderation of attendee submissions).
  if (!canModerate && story.createdByUserId !== actorUserId) {
    throw forbidden('You can only delete your own stories');
  }

  const deleted = await deleteStoryRecord(db, tenantId, id);
  return deleted;
}

export async function runStoriesCleanup() {
  const cleaned = await cleanupExpiredStories(db);
  return {
    cleanedCount: cleaned.length,
    cleanedIds: cleaned.map((c: any) => c.id)
  };
}
