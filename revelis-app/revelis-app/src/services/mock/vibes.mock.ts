import type {
  VibeProfile,
  VibeGroup,
  PartnerMatch,
  SwipeDecision,
} from '@/types';
import { mockEvents } from './data';

// ---------------------------------------------------------------------------
// Vibes matching mock service
//
// After a user confirms a booking they can choose how to experience the event:
//   • Solo            — attend alone, no matching
//   • Find a Partner  — swipe a deck of 5 candidates; a mutual right-swipe
//                       becomes a 1:1 match whose chat opens 72h before
//   • Find a Group     — auto-placed in a best-vibe-matched, 50:50 group;
//                       can be re-rolled up to 3 times; chat opens 72h before
//
// Candidates and groups are derived per-event (stable, deterministic) so every
// event surfaces its own fresh set of people, and the group / match names are
// always based on the event the user actually booked.
// ---------------------------------------------------------------------------

const avatar = (seed: string) =>
  `https://i.pravatar.cc/400?u=${encodeURIComponent(seed)}`;

interface PoolEntry {
  name: string;
  age: number;
  gender: 'male' | 'female';
  city: string;
  bio: string;
  interests: string[];
  personalityTags: string[];
  isVerified: boolean;
}

// A pool of real-feeling people. Kept gender-balanced (8 + 8) so groups can
// always be assembled at a 50:50 ratio.
const FEMALE_POOL: PoolEntry[] = [
  { name: 'Ananya Verma', age: 23, gender: 'female', city: 'Ahmedabad', bio: 'Dance enthusiast & festival lover', interests: ['Garba', 'Music', 'Food', 'Photography'], personalityTags: ['Energetic', 'Social', 'Garba Lover'], isVerified: true },
  { name: 'Meera Shah', age: 24, gender: 'female', city: 'Ahmedabad', bio: 'First big garba night — let’s go!', interests: ['Music', 'Dance', 'Art'], personalityTags: ['Creative', 'Friendly', 'Music Lover'], isVerified: true },
  { name: 'Riya Kapoor', age: 25, gender: 'female', city: 'Surat', bio: 'Concerts > everything', interests: ['Live Music', 'Travel', 'Coffee'], personalityTags: ['Chill', 'Curious', 'Night Owl'], isVerified: true },
  { name: 'Sneha Iyer', age: 22, gender: 'female', city: 'Ahmedabad', bio: 'Here for the dhol and the dandiya', interests: ['Garba', 'Foodie', 'Reels'], personalityTags: ['Bubbly', 'Social'], isVerified: false },
  { name: 'Diya Nair', age: 26, gender: 'female', city: 'Vadodara', bio: 'Will trade snacks for good vibes', interests: ['EDM', 'Dance', 'Fashion'], personalityTags: ['Energetic', 'Spontaneous'], isVerified: true },
  { name: 'Kavya Reddy', age: 23, gender: 'female', city: 'Ahmedabad', bio: 'Soft launch my dance moves tonight', interests: ['Music', 'Art', 'Travel'], personalityTags: ['Creative', 'Warm'], isVerified: true },
  { name: 'Ishita Joshi', age: 27, gender: 'female', city: 'Surat', bio: 'Group photos are non-negotiable', interests: ['Photography', 'Garba', 'Food'], personalityTags: ['Organised', 'Friendly'], isVerified: true },
  { name: 'Aisha Khan', age: 24, gender: 'female', city: 'Ahmedabad', bio: 'Last one off the dance floor', interests: ['Live Music', 'Dance', 'Cafes'], personalityTags: ['High-energy', 'Night Owl'], isVerified: false },
];

const MALE_POOL: PoolEntry[] = [
  { name: 'Ravi Deshmukh', age: 26, gender: 'male', city: 'Surat', bio: 'Weekend warrior, garba nights are the best', interests: ['Garba', 'Travel', 'Cricket'], personalityTags: ['Chill', 'Friendly', 'Night Owl'], isVerified: true },
  { name: 'Karan Mehta', age: 25, gender: 'male', city: 'Ahmedabad', bio: 'Front-of-stage or nothing', interests: ['Music', 'EDM', 'Sports'], personalityTags: ['Energetic', 'Outgoing'], isVerified: true },
  { name: 'Rohan Shah', age: 28, gender: 'male', city: 'Ahmedabad', bio: 'I know all the good food stalls', interests: ['Foodie', 'Garba', 'Comedy'], personalityTags: ['Funny', 'Social'], isVerified: true },
  { name: 'Dhruv Raval', age: 24, gender: 'male', city: 'Vadodara', bio: 'Here to make new festival friends', interests: ['Music', 'Travel', 'Photography'], personalityTags: ['Warm', 'Curious'], isVerified: true },
  { name: 'Aditya Rao', age: 27, gender: 'male', city: 'Ahmedabad', bio: 'Dandiya semi-pro, dance with me', interests: ['Garba', 'Dance', 'Fitness'], personalityTags: ['High-energy', 'Garba Lover'], isVerified: true },
  { name: 'Vivek Nanda', age: 26, gender: 'male', city: 'Surat', bio: 'Will plan the after-party', interests: ['EDM', 'Cars', 'Travel'], personalityTags: ['Planner', 'Outgoing'], isVerified: false },
  { name: 'Nikhil Pandya', age: 23, gender: 'male', city: 'Ahmedabad', bio: 'New in town, new to garba', interests: ['Music', 'Comedy', 'Food'], personalityTags: ['Chill', 'Friendly'], isVerified: true },
  { name: 'Arjun Malhotra', age: 29, gender: 'male', city: 'Ahmedabad', bio: 'Good vibes only ✦', interests: ['Live Music', 'Travel', 'Coffee'], personalityTags: ['Calm', 'Social'], isVerified: true },
];

// Stable hash for an event id so each event gets its own (repeatable) ordering.
function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function rotate<T>(arr: T[], by: number): T[] {
  const n = arr.length;
  const k = ((by % n) + n) % n;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

function toProfile(eventId: string, entry: PoolEntry, idx: number, likesYou: boolean): VibeProfile {
  const seed = `${eventId}-${entry.name}`;
  // Match score is stable per (event, person) and lands in a believable band.
  const score = 72 + (hash(seed) % 27); // 72-98
  return {
    id: `${eventId}-${idx}-${entry.name.replace(/\s+/g, '').toLowerCase()}`,
    userId: `vibe-${hash(seed)}`,
    name: entry.name,
    age: entry.age,
    gender: entry.gender,
    city: entry.city,
    avatar: avatar(seed),
    bio: entry.bio,
    matchScore: score,
    interests: entry.interests,
    personalityTags: entry.personalityTags,
    isVerified: entry.isVerified,
    likesYou,
  };
}

/** Short, event-based label used to name groups & matches. */
export function eventShortName(eventId: string, fallback = 'Your Event'): string {
  const ev = mockEvents.find((e) => e.id === eventId);
  const title = ev?.title ?? fallback;
  // Trim to the first 3 words so "Arijit Singh Live in Concert" → "Arijit Singh Live".
  return title.split(/\s+/).slice(0, 3).join(' ');
}

/** ISO timestamp 72h before the event starts (chat unlock time). */
export function chatActivationISO(eventId: string): string {
  const ev = mockEvents.find((e) => e.id === eventId);
  const start = ev?.startDate ? new Date(ev.startDate) : new Date(Date.now() + 7 * 864e5);
  return new Date(start.getTime() - 72 * 3600 * 1000).toISOString();
}

/** Whether the (partner/group) chat for an event has unlocked yet. */
export function isChatUnlocked(eventId: string): boolean {
  return Date.now() >= new Date(chatActivationISO(eventId)).getTime();
}

export const vibesService = {
  /**
   * 5 partner candidates for an event. ~2 of them already like you back.
   * `variant` re-rolls the deck (0 = first deck, 1+ after each "change partner")
   * so every re-roll surfaces a fresh, deterministic set of people.
   */
  getPartnerCandidates(eventId: string, variant = 0): VibeProfile[] {
    const seed = hash(eventId);
    // Interleave the gender pools, rotated by the event hash + re-roll variant,
    // then take 5.
    const f = rotate(FEMALE_POOL, seed + variant * 2);
    const m = rotate(MALE_POOL, (seed >> 2) + variant * 3);
    const interleaved: PoolEntry[] = [];
    for (let i = 0; i < Math.max(f.length, m.length); i++) {
      if (f[i]) interleaved.push(f[i]);
      if (m[i]) interleaved.push(m[i]);
    }
    return interleaved.slice(0, 5).map((entry, idx) =>
      // Make the 1st and 4th candidate already like you → guaranteed matches.
      toProfile(eventId, entry, idx, idx === 0 || idx === 3),
    );
  },

  /**
   * Candidate groups for an event, each 50:50 male:female (6 members + you).
   * Returns several so the user can re-roll (max 3 changes elsewhere).
   */
  getGroupsForEvent(eventId: string): VibeGroup[] {
    const seed = hash(eventId);
    const short = eventShortName(eventId);
    const activatesAt = chatActivationISO(eventId);
    return Array.from({ length: 4 }, (_, g) => {
      const f = rotate(FEMALE_POOL, seed + g * 3).slice(0, 3);
      const m = rotate(MALE_POOL, seed + g * 5).slice(0, 3);
      const members = [m[0], f[0], m[1], f[1], m[2], f[2]].map((entry, idx) =>
        toProfile(`${eventId}-g${g}`, entry, idx, false),
      );
      const vibeScore =
        Math.round(members.reduce((s, p) => s + p.matchScore, 0) / members.length);
      return {
        id: `${eventId}-group-${g}`,
        eventId,
        name: `${short} · Squad ${g + 1}`,
        members,
        vibeScore,
        chatActivatesAt: activatesAt,
      };
    });
  },

  /**
   * Resolve a swipe. A right-swipe on someone who already likes you returns a
   * confirmed PartnerMatch; everything else returns null.
   */
  resolveSwipe(
    eventId: string,
    profile: VibeProfile,
    decision: SwipeDecision,
  ): PartnerMatch | null {
    if (decision !== 'accept' || !profile.likesYou) return null;
    return {
      id: `match-${profile.id}`,
      eventId,
      profile,
      matchedAt: new Date().toISOString(),
      chatActivatesAt: chatActivationISO(eventId),
    };
  },
};
