// Real backend stories for the consumer story rail. Fetches the cross-tenant,
// unauthenticated /public/stories feed (active 24h event stories uploaded from
// the organizer dashboard) and maps them to the app's EventStory shape.
//
// Also carries attendee story submission: an authenticated, ticket-gated POST to
// /consumer/stories. Attendees aren't members of the organizer's tenant, so the
// tenant-scoped /stories routes reject them — the consumer route derives the
// tenant from the event instead.
//
// Media URLs are re-hosted onto the app's media proxy via resolveMediaUrl — the
// same step used for event images — so dashboard-uploaded media renders on
// cellular instead of showing black.

import { uploadAsync, FileSystemUploadType } from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';

import type { EventStory, StoryElement, StoryDrawPath } from '@/types';
import { apiRequest } from '@/lib/http/client';
import { resolveMediaUrl } from '@/lib/media-url';
import { ENDPOINTS } from '@/lib/http/endpoints';

const PUBLIC = { auth: false as const };

/** A story this user submitted, and where it stands with the organizer. */
export interface MyStory {
  id: string;
  eventId: string;
  eventTitle: string | null;
  mediaUrl: string;
  type: 'image' | 'video';
  caption?: string;
  createdAt: string;
  /** 'pending' until an organizer approves it onto the event. */
  status: 'pending' | 'live';
}

export interface SubmitStoryInput {
  eventId: string;
  /** Local file URI: the flattened JPEG for images, the raw clip for video. */
  uri: string;
  type: 'image' | 'video';
  caption?: string;
  /** Video only — overlays that couldn't be burned into the media on-device. */
  elements?: StoryElement[];
  drawing?: StoryDrawPath[];
}

const VIDEO_MIME_BY_EXT: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

function guessVideoMime(uri: string): string {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
  return VIDEO_MIME_BY_EXT[ext] ?? 'video/mp4';
}

/**
 * Submit a story for the organizer to review.
 *
 * This does NOT publish. The story lands as pending and only reaches the public
 * rail once the organizer approves it from their dashboard, so nothing here
 * should imply the story is live.
 */
export async function submitStory(input: SubmitStoryInput): Promise<MyStory> {
  const body: Record<string, unknown> = {
    eventId: input.eventId,
    mediaType: input.type,
    ...(input.caption ? { caption: input.caption } : {}),
  };

  if (input.type === 'video') {
    // A 30s clip is tens of MB — far past the API's 10MB body limit — so it
    // goes straight to storage and we submit only the resulting key.
    const mimeType = guessVideoMime(input.uri);
    const { uploadUrl, key } = await apiRequest<{ uploadUrl: string; key: string }>(
      ENDPOINTS.stories.uploadUrl,
      { method: 'POST', body: { eventId: input.eventId, mimeType } },
    );

    await uploadFileToUrl(input.uri, uploadUrl, mimeType);

    body.mediaKey = key;
    body.mimeType = mimeType;
    // Video can't be flattened on-device, so its layers travel as data.
    body.overlayElements = toOverlayElements(input);
  } else {
    // Recompress the already-flattened canvas so a large capture doesn't blow
    // the request size.
    const out = await ImageManipulator.manipulateAsync(input.uri, [], {
      compress: 0.8,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    if (!out.base64) throw new Error('Could not read your story image');
    body.media = out.base64;
    body.mimeType = 'image/jpeg';
  }

  const data = await apiRequest<any>(ENDPOINTS.stories.submit, {
    method: 'POST',
    // Image payloads are still sizeable and slow on cellular; 20s is tight.
    timeoutMs: 90_000,
    body,
  });

  return mapMyStory(data);
}

/**
 * PUT a local file straight to a presigned URL.
 *
 * Uses expo-file-system's uploadAsync rather than fetch: it streams the file
 * from disk natively, so a 30s clip never has to be held in JS memory (which
 * is the whole reason we're not sending it through the API). The request goes
 * to R2's origin, so it must carry no Authorization/tenant headers.
 */
async function uploadFileToUrl(uri: string, uploadUrl: string, mimeType: string) {
  const res = await uploadAsync(uploadUrl, uri, {
    httpMethod: 'PUT',
    uploadType: FileSystemUploadType.BINARY_CONTENT,
    headers: { 'Content-Type': mimeType },
  });

  if (res.status < 200 || res.status >= 300) {
    throw new Error('Your video could not be uploaded. Please try again.');
  }
}

/** Flatten the editor's layers into the wire shape the backend validates. */
function toOverlayElements(input: SubmitStoryInput) {
  const elements = (input.elements ?? []).map((el) => ({
    id: el.id,
    type: el.kind === 'text' ? ('text' as const) : ('sticker' as const),
    value: el.kind === 'text' ? el.text : el.emoji,
    x: el.x,
    y: el.y,
    scale: el.scale,
    rotation: el.rotation,
    ...(el.kind === 'text'
      ? { color: el.color, fontWeight: el.fontWeight, align: el.align, background: el.background }
      : {}),
  }));

  const strokes = (input.drawing ?? []).map((s, i) => ({
    id: `draw_${i}`,
    type: 'drawing' as const,
    value: s.d,
    // Strokes are already in a resolution-independent viewBox, so they carry no
    // separate origin — the renderer reads `value` alone.
    x: 0,
    y: 0,
    color: s.color,
    strokeWidth: s.strokeWidth,
  }));

  return [...elements, ...strokes];
}

function mapMyStory(s: any): MyStory {
  return {
    id: String(s?.id ?? ''),
    eventId: String(s?.eventId ?? ''),
    eventTitle: s?.eventTitle ?? null,
    mediaUrl: resolveMediaUrl(s?.mediaUrl) ?? '',
    type: s?.mediaType === 'video' ? 'video' : 'image',
    caption: s?.caption ?? undefined,
    createdAt: s?.createdAt ?? new Date().toISOString(),
    status: s?.status === 'live' || s?.ownerType === 'event' ? 'live' : 'pending',
  };
}

/** The caller's own stories with their real approval state. */
export async function getMyStories(eventId?: string): Promise<MyStory[]> {
  const data = await apiRequest<any[]>(ENDPOINTS.stories.mine, {
    method: 'GET',
    ...(eventId ? { query: { eventId } } : {}),
  });
  return (Array.isArray(data) ? data : []).map(mapMyStory).filter((s) => !!s.id);
}

/**
 * Rebuild the editor's layers from the flat `overlayElements` the backend
 * stores. Video only — an image story has its overlays burned into the pixels,
 * so it must render none of these or they'd be drawn twice.
 */
function fromOverlayElements(raw: unknown): Pick<EventStory, 'elements' | 'drawing'> {
  if (!Array.isArray(raw)) return {};

  const elements: StoryElement[] = [];
  const drawing: StoryDrawPath[] = [];

  for (const el of raw) {
    if (!el || typeof el !== 'object') continue;

    if (el.type === 'drawing') {
      drawing.push({
        d: String(el.value ?? ''),
        color: el.color ?? '#FFFFFF',
        strokeWidth: typeof el.strokeWidth === 'number' ? el.strokeWidth : 6,
      });
      continue;
    }

    const base = {
      id: String(el.id ?? ''),
      x: typeof el.x === 'number' ? el.x : 0.5,
      y: typeof el.y === 'number' ? el.y : 0.5,
      rotation: typeof el.rotation === 'number' ? el.rotation : 0,
      scale: typeof el.scale === 'number' ? el.scale : 1,
    };

    if (el.type === 'text') {
      elements.push({
        ...base,
        kind: 'text',
        text: String(el.value ?? ''),
        color: el.color ?? '#FFFFFF',
        fontWeight: el.fontWeight ?? '600',
        align: el.align ?? 'center',
        background: el.background ?? 'none',
      });
    } else if (el.type === 'sticker') {
      elements.push({ ...base, kind: 'sticker', emoji: String(el.value ?? '') });
    }
  }

  return {
    ...(elements.length ? { elements } : {}),
    ...(drawing.length ? { drawing } : {}),
  };
}

export async function getPublicStories(): Promise<EventStory[]> {
  const data = await apiRequest<any[]>(ENDPOINTS.stories.public, { method: 'GET', ...PUBLIC });
  return (Array.isArray(data) ? data : [])
    .map((s): EventStory | null => {
      if (!s?.id || !s?.eventId) return null;
      const isVideo = s.mediaType === 'video';
      return {
        id: String(s.id),
        eventId: String(s.eventId),
        // Creator identity isn't exposed on the public feed; the viewer falls
        // back to the event/organizer as the author.
        userId: '',
        mediaUrl: resolveMediaUrl(s.mediaUrl) ?? '',
        type: isVideo ? 'video' : 'image',
        viewCount: typeof s.viewCount === 'number' ? s.viewCount : 0,
        likeCount: 0,
        createdAt: s.createdAt ?? new Date().toISOString(),
        ...(isVideo ? fromOverlayElements(s.overlayElements) : {}),
      };
    })
    .filter((s): s is EventStory => !!s && !!s.mediaUrl);
}
