import { z } from 'zod';

const uuidSchema = z.string().uuid();

export const storyIdParamsSchema = z.object({
  id: uuidSchema
});

export const createStorySchema = z.object({
  ownerType: z.enum(['user', 'organizer', 'event']),
  ownerId: uuidSchema,
  eventId: uuidSchema.optional(),
  mediaUrl: z.string().trim().url(),
  mediaType: z.enum(['image', 'video']).optional().default('image'),
  caption: z.string().trim().max(1000).optional()
});

export const promoteStorySchema = z.object({
  eventId: uuidSchema
});

// Editor overlay layer (text / sticker / drawing). Positions are relative 0-1 so
// they survive the phone→dashboard viewport change; see the story editor.
const overlayElementSchema = z.object({
  id: z.string().trim().max(64),
  type: z.enum(['text', 'sticker', 'drawing']),
  value: z.string().max(2000),
  x: z.number().min(-1).max(2),
  y: z.number().min(-1).max(2),
  scale: z.number().min(0.1).max(10).optional(),
  rotation: z.number().optional(),
  color: z.string().trim().max(32).optional(),
  // Drawing strokes only — without it the viewer can't reproduce the pen weight.
  strokeWidth: z.number().min(0).max(200).optional(),
  // Text only.
  fontWeight: z.enum(['400', '500', '600']).optional(),
  align: z.enum(['left', 'center', 'right']).optional(),
  background: z.enum(['none', 'pill', 'solid']).optional()
});

export const STORY_VIDEO_MIME_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm'
};

// Ask for a direct-to-R2 upload slot. Video can't ride in the JSON body: a
// 30s clip is tens of MB and the API rejects anything over 10MB, so the app
// PUTs the file straight to storage and submits only the resulting key.
export const storyUploadUrlSchema = z.object({
  eventId: uuidSchema,
  mimeType: z.string().trim().refine((m) => m in STORY_VIDEO_MIME_EXT, {
    message: 'Unsupported video format. Use MP4, MOV or WebM.'
  })
});

// Attendee submission from the app. Deliberately NOT `createStorySchema`:
// the submitter never chooses ownerType/ownerId (that's what made it possible
// to post straight to the public rail), and eventId is required because it's
// both the ticket-gate subject and the review destination.
//
// Media arrives one of two ways: images inline as base64 (small once flattened
// and compressed, and they need server-side sharp processing anyway), video as
// a `mediaKey` already uploaded via `storyUploadUrlSchema`.
export const submitStorySchema = z
  .object({
    eventId: uuidSchema,
    /** base64 data URI, or raw base64, of the captured image. */
    media: z.string().min(1).optional(),
    /** R2 object key from a prior upload-url grant. Video only. */
    mediaKey: z.string().trim().min(1).max(512).optional(),
    mediaType: z.enum(['image', 'video']).optional().default('image'),
    mimeType: z.string().trim().max(100).optional(),
    caption: z.string().trim().max(1000).optional(),
    // Video only — images arrive already flattened.
    overlayElements: z.array(overlayElementSchema).max(50).optional()
  })
  .refine((v) => (v.mediaType === 'video' ? !!v.mediaKey : !!v.media), {
    message: 'Video stories must reference an uploaded mediaKey; images must include media.',
    path: ['media']
  });

export const storyReplySchema = z.object({
  message: z.string().trim().min(1).max(2000)
});

export const storyReactionSchema = z.object({
  reactionType: z.string().trim().min(1).max(32)
});

export const storyListQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  ownerType: z.enum(['user', 'organizer', 'event']).optional(),
  ownerId: uuidSchema.optional()
});

export type StoryIdParamsInput = z.infer<typeof storyIdParamsSchema>;
export type CreateStoryInput = z.infer<typeof createStorySchema>;
export type SubmitStoryInput = z.infer<typeof submitStorySchema>;
export type StoryUploadUrlInput = z.infer<typeof storyUploadUrlSchema>;
export type OverlayElementInput = z.infer<typeof overlayElementSchema>;
export type PromoteStoryInput = z.infer<typeof promoteStorySchema>;
export type StoryReplyInput = z.infer<typeof storyReplySchema>;
export type StoryReactionInput = z.infer<typeof storyReactionSchema>;
export type StoryListQueryInput = z.infer<typeof storyListQuerySchema>;
