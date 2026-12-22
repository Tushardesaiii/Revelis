import type {
  PartnerMatch,
  VibeGroup,
  VibeProfile,
  EventVibeSelection,
} from '@/types';
import { POSTERS } from './images';

// ---------------------------------------------------------------------------
// Vibes seed — pre-populated partner & group chats so the Vibes tab has
// content on first launch (demo / mock). Each chat carries its own
// `chatActivatesAt` (chat opens 72h before the event), so the timeline alone
// determines whether a chat is locked, active, or for a finished event:
//
//   • Partner · activated  — event in 48h  → chat OPEN (48h < 72h window)
//   • Partner · finished   — event 2d ago  → chat OPEN, event already ended
//   • Group   · locked     — event in 6d   → chat LOCKED (>72h away)
//   • Group   · activated  — event in 48h  → chat OPEN
// ---------------------------------------------------------------------------

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const now = Date.now();

const iso = (ms: number) => new Date(ms).toISOString();
/** Chat unlock time for an event = 72h before it starts. */
const activationFor = (eventStartMs: number) => iso(eventStartMs - 72 * HOUR);
const avatar = (seed: string) =>
  `https://i.pravatar.cc/400?u=${encodeURIComponent(seed)}`;

type ProfileSeed = Pick<
  VibeProfile,
  'name' | 'age' | 'gender' | 'city' | 'bio' | 'matchScore' | 'interests' | 'personalityTags' | 'isVerified'
>;

function profile(eventId: string, idx: number, p: ProfileSeed): VibeProfile {
  const key = `${eventId}-${p.name}`;
  return {
    id: `${eventId}-${idx}-${p.name.replace(/\s+/g, '').toLowerCase()}`,
    userId: `vibe-seed-${key}`,
    name: p.name,
    age: p.age,
    gender: p.gender,
    city: p.city,
    avatar: avatar(key),
    bio: p.bio,
    matchScore: p.matchScore,
    interests: p.interests,
    personalityTags: p.personalityTags,
    isVerified: p.isVerified,
    likesYou: true,
  };
}

// Event timelines (relative to launch) -------------------------------------
const P1_START = now + 2 * DAY; // partner · activated (48h before)
const P2_START = now - 2 * DAY; // partner · finished
const G1_START = now + 6 * DAY; // group   · locked
const G2_START = now + 2 * DAY; // group   · activated (48h before)

// Partner chats ------------------------------------------------------------
export const SEED_MATCHES: PartnerMatch[] = [
  {
    id: 'seed-match-1',
    eventId: 'seed-p1',
    profile: profile('seed-p1', 0, {
      name: 'Ananya Verma',
      age: 23,
      gender: 'female',
      city: 'Ahmedabad',
      bio: 'Dance enthusiast & festival lover',
      matchScore: 94,
      interests: ['Live Music', 'Dance', 'Photography'],
      personalityTags: ['Energetic', 'Social'],
      isVerified: true,
    }),
    matchedAt: iso(now - 1 * DAY),
    chatActivatesAt: activationFor(P1_START),
  },
  {
    id: 'seed-match-2',
    eventId: 'seed-p2',
    profile: profile('seed-p2', 0, {
      name: 'Karan Mehta',
      age: 25,
      gender: 'male',
      city: 'Ahmedabad',
      bio: 'Front-of-stage or nothing',
      matchScore: 88,
      interests: ['Garba', 'EDM', 'Sports'],
      personalityTags: ['Outgoing', 'Garba Lover'],
      isVerified: true,
    }),
    matchedAt: iso(now - 9 * DAY),
    chatActivatesAt: activationFor(P2_START),
  },
];

// Group chats --------------------------------------------------------------
function buildGroup(
  eventId: string,
  id: string,
  name: string,
  startMs: number,
  members: ProfileSeed[],
): VibeGroup {
  const built = members.map((m, i) => profile(eventId, i, m));
  const vibeScore = Math.round(
    built.reduce((s, p) => s + p.matchScore, 0) / built.length,
  );
  return { id, eventId, name, members: built, vibeScore, chatActivatesAt: activationFor(startMs) };
}

export const SEED_GROUPS: Record<string, VibeGroup> = {
  'seed-g1': buildGroup('seed-g1', 'seed-group-1', 'EDM Night · Squad 2', G1_START, [
    { name: 'Ravi Deshmukh', age: 26, gender: 'male', city: 'Surat', bio: 'Weekend warrior', matchScore: 90, interests: ['EDM'], personalityTags: ['Chill'], isVerified: true },
    { name: 'Meera Shah', age: 24, gender: 'female', city: 'Ahmedabad', bio: 'First big night', matchScore: 92, interests: ['Music'], personalityTags: ['Creative'], isVerified: true },
    { name: 'Vivek Nanda', age: 26, gender: 'male', city: 'Surat', bio: 'Will plan the after-party', matchScore: 89, interests: ['EDM'], personalityTags: ['Planner'], isVerified: false },
    { name: 'Diya Nair', age: 26, gender: 'female', city: 'Vadodara', bio: 'Good vibes only', matchScore: 93, interests: ['EDM'], personalityTags: ['Energetic'], isVerified: true },
  ]),
  'seed-g2': buildGroup('seed-g2', 'seed-group-2', 'Moonlight Garba · Squad 1', G2_START, [
    { name: 'Aditya Rao', age: 27, gender: 'male', city: 'Ahmedabad', bio: 'Dandiya semi-pro', matchScore: 95, interests: ['Garba'], personalityTags: ['High-energy'], isVerified: true },
    { name: 'Kavya Reddy', age: 23, gender: 'female', city: 'Ahmedabad', bio: 'Soft launch my moves', matchScore: 91, interests: ['Dance'], personalityTags: ['Warm'], isVerified: true },
    { name: 'Rohan Shah', age: 28, gender: 'male', city: 'Ahmedabad', bio: 'I know the food stalls', matchScore: 87, interests: ['Foodie'], personalityTags: ['Funny'], isVerified: true },
    { name: 'Ishita Joshi', age: 27, gender: 'female', city: 'Surat', bio: 'Group photos non-negotiable', matchScore: 90, interests: ['Photography'], personalityTags: ['Organised'], isVerified: true },
  ]),
};

// Selections — drive the per-event title & poster shown on each chat row ----
export const SEED_SELECTIONS: Record<string, EventVibeSelection> = {
  'seed-p1': {
    eventId: 'seed-p1',
    eventTitle: 'Arijit Singh Live in Concert',
    eventPoster: POSTERS.stadium,
    mode: 'partner',
    groupChangesUsed: 0,
  },
  'seed-p2': {
    eventId: 'seed-p2',
    eventTitle: 'Kirtidan Gadhvi Live · Neon Garba',
    eventPoster: POSTERS.garba1,
    mode: 'partner',
    groupChangesUsed: 0,
  },
  'seed-g1': {
    eventId: 'seed-g1',
    eventTitle: 'EDM Night ft. Ritviz',
    eventPoster: POSTERS.edm,
    mode: 'group',
    groupId: 'seed-group-1',
    groupChangesUsed: 0,
  },
  'seed-g2': {
    eventId: 'seed-g2',
    eventTitle: 'Moonlight Garba Fest',
    eventPoster: POSTERS.garba2,
    mode: 'group',
    groupId: 'seed-group-2',
    groupChangesUsed: 0,
  },
};
