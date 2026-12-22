import { apiRequest } from '@/lib/http/client';
import { ENDPOINTS } from '@/lib/http/endpoints';

export interface LikeResult {
  liked: boolean;
  likeCount: number;
}

// Consumer event-likes API. All calls require an authenticated user (default).
export const likesApi = {
  /** Event ids the current user has liked. */
  async likedIds(): Promise<string[]> {
    const data = await apiRequest<any>(ENDPOINTS.likes.list, { method: 'GET' });
    return Array.isArray(data) ? data.filter((x): x is string => typeof x === 'string') : [];
  },

  async like(eventId: string): Promise<LikeResult> {
    const data = await apiRequest<any>(ENDPOINTS.likes.forEvent(eventId), { method: 'POST' });
    return { liked: !!data?.liked, likeCount: Number(data?.likeCount ?? 0) };
  },

  async unlike(eventId: string): Promise<LikeResult> {
    const data = await apiRequest<any>(ENDPOINTS.likes.forEvent(eventId), { method: 'DELETE' });
    return { liked: !!data?.liked, likeCount: Number(data?.likeCount ?? 0) };
  },
};
