// Real backend implementation of IUserService against the authenticated
// consumer profile surface (/consumer/profile). Tenant-free; the server scopes
// to the authenticated user, so the userId argument is implicit.

import type { InterestDNA, MatchScoreBreakdown, User } from '@/types';
import type { IUserService } from '../types';
import { apiRequest } from '@/lib/http/client';
import { ApiError } from '@/lib/http/errors';
import { mapBackendUser } from './mappers';
import { ENDPOINTS } from '@/lib/http/endpoints';

export class ApiUserService implements IUserService {
  async getProfile(_userId: string): Promise<User> {
    const raw = await apiRequest<any>(ENDPOINTS.consumer.profile, { method: 'GET' });
    return mapBackendUser(raw);
  }

  async updateProfile(_userId: string, data: Partial<User>): Promise<User> {
    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.fullName = data.name;
    if (data.email !== undefined) patch.email = data.email;
    if (data.city !== undefined) patch.city = data.city;
    if (data.interests !== undefined) patch.interests = data.interests;
    if (data.gender !== undefined) patch.gender = data.gender;
    if (data.dob !== undefined) patch.dateOfBirth = data.dob;
    if (data.avatar !== undefined) patch.avatarUrl = data.avatar;

    // Nothing mappable to persist — return the current profile unchanged
    // (the endpoint rejects an empty patch).
    if (Object.keys(patch).length === 0) {
      return this.getProfile(_userId);
    }

    const raw = await apiRequest<any>(ENDPOINTS.consumer.profile, { method: 'PATCH', body: patch });
    return mapBackendUser(raw);
  }

  async updateInterestDNA(_userId: string, dna: InterestDNA): Promise<InterestDNA> {
    // Persist the selected categories as the user's interests. The richer DNA
    // (social vibe / energy / budget) has no backend store yet (Pending P5).
    await apiRequest(ENDPOINTS.consumer.profile, {
      method: 'PATCH',
      body: { interests: dna.categories },
    });
    return dna;
  }

  async uploadAvatar(_userId: string, base64: string, mimeType: string): Promise<string> {
    const res = await apiRequest<{ avatarUrl: string }>(ENDPOINTS.consumer.avatar, {
      method: 'POST',
      body: { image: base64, mimeType },
    });
    return res.avatarUrl;
  }

  async getMatchScore(_userId: string, _eventId: string): Promise<MatchScoreBreakdown> {
    // No match-scoring engine in the backend yet (Pending P5).
    throw new ApiError({
      code: 'NOT_IMPLEMENTED',
      message: 'Match scoring is not available yet.',
      status: 501,
    });
  }
}
