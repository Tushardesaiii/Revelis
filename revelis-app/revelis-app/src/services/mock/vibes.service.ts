// Mock implementation of IVibesService for EXPO_PUBLIC_IS_MOCK=true. Wraps the
// deterministic mock pool in vibes.mock.ts so the Vibes tab works offline / in
// demos with the exact same screens that drive the real backend in live mode.

import type { PartnerMatch, VibeAttendance, VibeChatMessage, VibeGroup, VibeMode, VibeProfile } from '@/types';
import type { IVibesService, VibeParticipation, VibeProfileState, VibeRoomType } from '../types';
import { vibesService as mockPool, chatActivationISO } from './vibes.mock';

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));

export class MockVibesService implements IVibesService {
  private profile: VibeProfileState = { onboarded: false, consented: false, tags: {} };
  private participations = new Map<string, VibeParticipation>();
  private candidateCache = new Map<string, VibeProfile[]>();
  private matches: PartnerMatch[] = [];
  private groups = new Map<string, VibeGroup>();
  private messages = new Map<string, VibeChatMessage[]>();

  private part(eventId: string): VibeParticipation {
    let p = this.participations.get(eventId);
    if (!p) {
      p = { eventId, mode: 'solo', attendance: null, groupId: null, partnerChangesUsed: 0, groupChangesUsed: 0 };
      this.participations.set(eventId, p);
    }
    return p;
  }

  async getProfile() {
    await delay();
    return { ...this.profile };
  }
  async updateProfile(input: { tags?: Record<string, string[]>; onboarded?: boolean; consented?: boolean }) {
    await delay();
    this.profile = {
      tags: input.tags ?? this.profile.tags,
      onboarded: input.onboarded ?? this.profile.onboarded,
      consented: input.consented ?? this.profile.consented,
    };
    return { ...this.profile };
  }

  async getParticipation(eventId: string) {
    await delay();
    return { ...this.part(eventId) };
  }
  async setMode(eventId: string, mode: VibeMode) {
    await delay();
    const p = this.part(eventId);
    p.mode = mode;
    p.attendance = null;
    return { ...p };
  }
  async setAttendance(eventId: string, attendance: VibeAttendance) {
    await delay();
    const p = this.part(eventId);
    p.attendance = attendance;
    return { ...p };
  }

  async getCandidates(eventId: string, _limit = 10) {
    await delay();
    const variant = this.part(eventId).partnerChangesUsed;
    const list = mockPool.getPartnerCandidates(eventId, variant);
    this.candidateCache.set(eventId, list);
    return list;
  }

  async swipe(eventId: string, targetUserId: string, decision: 'accept' | 'reject') {
    await delay(60);
    const profile = this.candidateCache.get(eventId)?.find((p) => p.userId === targetUserId);
    if (!profile) return null;
    const match = mockPool.resolveSwipe(eventId, profile, decision);
    if (match && !this.matches.some((m) => m.id === match.id)) this.matches.push(match);
    return match;
  }

  async changePartner(eventId: string) {
    await delay();
    const p = this.part(eventId);
    if (p.partnerChangesUsed >= 3) return { changesLeft: 0 };
    p.partnerChangesUsed += 1;
    this.matches = this.matches.filter((m) => m.eventId !== eventId);
    return { changesLeft: 3 - p.partnerChangesUsed };
  }

  async getMatches(eventId?: string) {
    await delay();
    return eventId ? this.matches.filter((m) => m.eventId === eventId) : [...this.matches];
  }

  async joinGroup(eventId: string) {
    await delay();
    const existing = this.groups.get(eventId);
    if (existing) return existing;
    const g = mockPool.getGroupsForEvent(eventId)[0];
    this.groups.set(eventId, g);
    this.part(eventId).mode = 'group';
    this.part(eventId).groupId = g.id;
    return g;
  }

  async getGroups() {
    await delay();
    return [...this.groups.values()];
  }

  async changeGroup(eventId: string) {
    await delay();
    const p = this.part(eventId);
    if (p.groupChangesUsed >= 3) return { group: this.groups.get(eventId) ?? null, changesLeft: 0 };
    const all = mockPool.getGroupsForEvent(eventId);
    const currentId = this.groups.get(eventId)?.id;
    const idx = all.findIndex((g) => g.id === currentId);
    const next = all[(idx + 1) % all.length];
    this.groups.set(eventId, next);
    p.groupChangesUsed += 1;
    p.groupId = next.id;
    return { group: next, changesLeft: 3 - p.groupChangesUsed };
  }

  async getChatHistory(roomType: VibeRoomType, roomId: string) {
    await delay();
    return this.messages.get(`${roomType}:${roomId}`) ?? [];
  }

  async sendChatMessage(roomType: VibeRoomType, roomId: string, body: string) {
    await delay(50);
    const key = `${roomType}:${roomId}`;
    const msg: VibeChatMessage = {
      id: `m-${key}-${Date.now()}`,
      senderUserId: 'me',
      senderName: 'You',
      body,
      isMine: true,
      createdAt: new Date().toISOString(),
    };
    const list = this.messages.get(key) ?? [];
    list.push(msg);
    this.messages.set(key, list);
    return msg;
  }
}

export { chatActivationISO };
