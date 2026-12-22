import type { User, InterestDNA, MatchScoreBreakdown } from '@/types';
import type { IUserService } from '../types';
import { mockUsers } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

export class MockUserService implements IUserService {
  async getProfile(userId: string): Promise<User> {
    await delay();
    const user = mockUsers.find((u) => u.id === userId);
    if (!user) throw new Error(`User ${userId} not found`);
    return { ...user };
  }

  async updateProfile(userId: string, data: Partial<User>): Promise<User> {
    await delay(200);
    const idx = mockUsers.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error(`User ${userId} not found`);
    Object.assign(mockUsers[idx], data);
    return { ...mockUsers[idx] };
  }

  async updateInterestDNA(
    userId: string,
    dna: InterestDNA,
  ): Promise<InterestDNA> {
    await delay(200);
    const idx = mockUsers.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error(`User ${userId} not found`);
    mockUsers[idx].dna = dna;
    return dna;
  }

  async uploadAvatar(_userId: string, base64: string, mimeType: string): Promise<string> {
    await delay(200);
    // Mock mode keeps the image inline as a data-URI.
    return `data:${mimeType};base64,${base64.replace(/^data:[^;]+;base64,/, '')}`;
  }

  async getMatchScore(
    _userId: string,
    _eventId: string,
  ): Promise<MatchScoreBreakdown> {
    await delay();
    return {
      musicTaste: 85 + Math.floor(Math.random() * 10),
      socialVibe: 78 + Math.floor(Math.random() * 15),
      locationFit: 90 + Math.floor(Math.random() * 10),
      budgetFit: 70 + Math.floor(Math.random() * 20),
      friendsGoing: 60 + Math.floor(Math.random() * 30),
      total: 80 + Math.floor(Math.random() * 15),
    };
  }
}
