// Real backend implementation of IVibesService against the consumer Vibes
// surface (/vibes/*). Authenticated, no tenant. Matchmaking is among real
// attendees of the event (people with a confirmed booking who opted in).

import type { PartnerMatch, VibeAttendance, VibeChatMessage, VibeGroup, VibeMode, VibeProfile } from '@/types';
import type { IVibesService, VibeParticipation, VibeProfileState, VibeRoomType } from '../types';
import { apiRequest } from '@/lib/http/client';
import { resolveAvatarUri } from '@/services/mock/images';
import { ENDPOINTS } from '@/lib/http/endpoints';

// App uses 'not-going'; backend enum is 'not_going'.
const toApiAttendance = (a: VibeAttendance) => (a === 'not-going' ? 'not_going' : 'going');
const fromApiAttendance = (a: string | null | undefined): VibeAttendance | null =>
  a === 'not_going' ? 'not-going' : a === 'going' ? 'going' : null;

function mapParticipation(raw: any): VibeParticipation {
  return {
    eventId: raw?.eventId ?? '',
    mode: (raw?.mode ?? 'solo') as VibeMode,
    attendance: fromApiAttendance(raw?.attendance),
    groupId: raw?.groupId ?? null,
    partnerChangesUsed: raw?.partnerChangesUsed ?? 0,
    groupChangesUsed: raw?.groupChangesUsed ?? 0,
  };
}

// Backend already returns VibeProfile/PartnerMatch/VibeGroup-shaped objects, so
// the only work here is the avatar: it arrives as a raw-origin `/cdn/<key>` URL
// that phones on cellular can't load, so resolving it at this boundary is what
// keeps every vibes surface (chat header, message rows, participants, profile
// sheet) from rendering empty circles.
const asProfile = (p: any): VibeProfile => {
  const profile = p as VibeProfile;
  if (!profile) return profile;
  return {
    ...profile,
    avatar: resolveAvatarUri(profile.avatar, profile.userId ?? profile.id ?? profile.name),
  };
};

const asMatch = (m: any): PartnerMatch =>
  ({ ...m, profile: m?.profile ? asProfile(m.profile) : m?.profile }) as PartnerMatch;

const asGroup = (g: any): VibeGroup =>
  ({ ...g, members: Array.isArray(g?.members) ? g.members.map(asProfile) : [] }) as VibeGroup;

export class ApiVibesService implements IVibesService {
  async getProfile(): Promise<VibeProfileState> {
    return apiRequest<VibeProfileState>(ENDPOINTS.vibes.profile, { method: 'GET' });
  }

  async updateProfile(input: { tags?: Record<string, string[]>; onboarded?: boolean; consented?: boolean }): Promise<VibeProfileState> {
    return apiRequest<VibeProfileState>(ENDPOINTS.vibes.profile, { method: 'PATCH', body: input });
  }

  async getParticipation(eventId: string): Promise<VibeParticipation> {
    const raw = await apiRequest<any>(ENDPOINTS.vibes.participation(eventId), { method: 'GET' });
    return mapParticipation(raw);
  }

  async setMode(eventId: string, mode: VibeMode): Promise<VibeParticipation> {
    const raw = await apiRequest<any>(ENDPOINTS.vibes.mode(eventId), { method: 'PUT', body: { mode } });
    return mapParticipation(raw);
  }

  async setAttendance(eventId: string, attendance: VibeAttendance): Promise<VibeParticipation> {
    const raw = await apiRequest<any>(ENDPOINTS.vibes.attendance(eventId), {
      method: 'PUT',
      body: { attendance: toApiAttendance(attendance) },
    });
    return mapParticipation(raw);
  }

  async getCandidates(eventId: string, limit = 10): Promise<VibeProfile[]> {
    const rows = await apiRequest<any[]>(ENDPOINTS.vibes.candidates(eventId), {
      method: 'GET',
      query: { limit },
    });
    return (Array.isArray(rows) ? rows : []).map(asProfile);
  }

  async swipe(eventId: string, targetUserId: string, decision: 'accept' | 'reject'): Promise<PartnerMatch | null> {
    const res = await apiRequest<{ match: any }>(ENDPOINTS.vibes.swipe(eventId), {
      method: 'POST',
      body: { targetUserId, decision },
    });
    return res?.match ? asMatch(res.match) : null;
  }

  async changePartner(eventId: string): Promise<{ changesLeft: number }> {
    return apiRequest<{ changesLeft: number }>(ENDPOINTS.vibes.changePartner(eventId), { method: 'POST' });
  }

  async getMatches(eventId?: string): Promise<PartnerMatch[]> {
    const rows = await apiRequest<any[]>(ENDPOINTS.vibes.matches, { method: 'GET', query: eventId ? { eventId } : undefined });
    return (Array.isArray(rows) ? rows : []).map(asMatch);
  }

  async joinGroup(eventId: string): Promise<VibeGroup> {
    const raw = await apiRequest<any>(ENDPOINTS.vibes.groupJoin(eventId), { method: 'POST' });
    return asGroup(raw);
  }

  async getGroups(): Promise<VibeGroup[]> {
    const rows = await apiRequest<any[]>(ENDPOINTS.vibes.groups, { method: 'GET' });
    return (Array.isArray(rows) ? rows : []).map(asGroup);
  }

  async changeGroup(eventId: string): Promise<{ group: VibeGroup | null; changesLeft: number }> {
    const res = await apiRequest<{ group: any; changesLeft: number }>(ENDPOINTS.vibes.groupChange(eventId), { method: 'POST' });
    return { group: res?.group ? asGroup(res.group) : null, changesLeft: res?.changesLeft ?? 0 };
  }

  async getChatHistory(roomType: VibeRoomType, roomId: string): Promise<VibeChatMessage[]> {
    const rows = await apiRequest<any[]>(ENDPOINTS.vibes.chat(roomType, roomId), { method: 'GET' });
    return (Array.isArray(rows) ? rows : []) as VibeChatMessage[];
  }

  async sendChatMessage(roomType: VibeRoomType, roomId: string, body: string): Promise<VibeChatMessage> {
    return apiRequest<VibeChatMessage>(ENDPOINTS.vibes.chat(roomType, roomId), { method: 'POST', body: { body } });
  }
}
