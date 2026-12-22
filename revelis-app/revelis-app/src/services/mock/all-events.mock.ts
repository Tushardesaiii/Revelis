import type { Event } from '@/types';
import { mockEvents, mockVenues } from './data';
import { POSTERS } from './images';

// ---------------------------------------------------------------------------
// All Events — a large, generated catalogue for the home "All Events" grid.
//
// The 10 hand-authored events in `mockEvents` headline the list; the rest are
// procedurally generated so the grid has enough volume (100 total) to exercise
// lazy / paginated loading. Generation is deterministic (index-driven, no
// randomness) so ids and ordering stay stable across reloads.
// ---------------------------------------------------------------------------

const CATEGORY_POOLS: Record<string, { posters: string[]; artists: string[]; titles: string[] }> = {
  garba: {
    posters: [POSTERS.garba1, POSTERS.garba2, POSTERS.garba3, POSTERS.garba4],
    artists: ['Kirtidan Gadhvi', 'Aditya Gadhvi', 'Geeta Rabari', 'Falguni Pathak', 'Atul Purohit', 'Jignesh Kaviraj'],
    titles: ['Raas Garba Night', 'Sanedo Garba Utsav', 'Neon Navratri', 'Dandiya Dhamaka', 'Garba Mahotsav', 'Khelaiya Nights'],
  },
  concert: {
    posters: [POSTERS.stadium],
    artists: ['Arijit Singh', 'Shreya Ghoshal', 'Sonu Nigam', 'Vishal-Shekhar', 'Sunidhi Chauhan', 'KK Tribute'],
    titles: ['Live in Concert', 'Unplugged Evening', 'Bollywood Night', 'Soulful Live', 'The Grand Concert', 'Acoustic Sessions'],
  },
  music: {
    posters: [POSTERS.edm],
    artists: ['Ritviz', 'Nucleya', 'Anish Sood', 'DJ Skip', 'Lost Stories', 'Zaeden'],
    titles: ['EDM Night', 'Bass Drop Festival', 'Electronic Vibes', 'Sunset Sessions', 'Rave Republic', 'Beats & Bass'],
  },
  comedy: {
    posters: [POSTERS.comedy1, POSTERS.comedy2],
    artists: ['Zakir Khan', 'Aakash Gupta', 'Anubhav Singh Bassi', 'Samay Raina', 'Kenny Sebastian', 'Rahul Dua'],
    titles: ['Stand-Up Special', 'Comedy Club Night', 'Live & Unfiltered', 'Laugh Riot', 'Open Mic Night', 'The Comedy Hour'],
  },
  family: {
    posters: [POSTERS.cinema],
    artists: [],
    titles: ['Family Movie Night', 'Kids Carnival', 'Weekend Screening', 'Cartoon Fiesta', 'Family Fun Day', 'Magic Show'],
  },
  sports: {
    posters: [POSTERS.cricket],
    artists: [],
    titles: ['IPL Screening', 'Football Fan Park', 'Cricket Carnival', 'Match Day Live', 'Sports Bar Screening', 'Derby Night'],
  },
};

const VENUE_AREAS = ['SG Highway', 'Bopal', 'Satellite', 'Maninagar', 'Prahlad Nagar', 'Vastrapur', 'Gota', 'Chandkheda'];
const CATEGORY_CYCLE = ['garba', 'concert', 'music', 'comedy', 'family', 'sports'];
const SAFETY = ['sos-button', 'cctv', 'female-marshals', 'medical-tent', 'safe-ride-home'];

function pick<T>(arr: T[], i: number): T {
  return arr[i % arr.length];
}

function generateEvent(i: number): Event {
  const category = pick(CATEGORY_CYCLE, i);
  const pool = CATEGORY_POOLS[category];
  const poster = pick(pool.posters, i);
  const titleBase = pick(pool.titles, Math.floor(i / CATEGORY_CYCLE.length));
  const venue = pick(mockVenues, i);
  const area = pick(VENUE_AREAS, i);
  const day = ((i * 2) % 27) + 1; // 1..27
  const startDate = `2025-11-${String(day).padStart(2, '0')}`;
  const hours = [18, 19, 20, 21];
  const startTime = `${pick(hours, i)}:${i % 2 === 0 ? '00' : '30'}`;
  const lineup = pool.artists.length ? [pick(pool.artists, i), pick(pool.artists, i + 1)] : [];
  const headliner = lineup[0];

  return {
    id: `e${i + 100}`,
    title: headliner ? `${headliner} · ${titleBase}` : `${titleBase} — ${area}`,
    subtitle: `${titleBase} at ${area}`,
    description: `A vibrant ${category} experience in ${area}, Ahmedabad. ${titleBase} brings together great energy, food stalls, and an unforgettable crowd.`,
    images: [poster],
    venue,
    city: 'Ahmedabad',
    startDate,
    endDate: startDate,
    startTime,
    category,
    tags: [category, 'ahmedabad', area.toLowerCase().replace(/\s+/g, '-')],
    priceFrom: 199 + ((i % 12) * 100),
    matchScore: 60 + ((i * 7) % 40),
    attendeeCount: 200 + ((i * 137) % 12000),
    likeCount: (i * 53) % 900,
    friendsGoing: i % 3 === 0 ? ['u2', 'u3'] : i % 3 === 1 ? ['u4'] : [],
    artistLineup: lineup,
    safetyFeatures: SAFETY.slice(0, (i % 4) + 2),
    refundPolicy: 'Full refund up to 48h before event. 50% up to 24h. No refund after.',
    isLive: false,
    isFeatured: false,
    organizerId: i % 2 === 0 ? 'u7' : 'u9',
  };
}

// Dummy event generation disabled — the app uses real backend events only.
// Kept at 0 (rather than deleting the generator) so the mock service layer that
// no-backend features still rely on keeps compiling.
const GENERATED_COUNT = 0;

export const mockAllEvents: Event[] = [
  ...mockEvents,
  ...Array.from({ length: GENERATED_COUNT }, (_, i) => generateEvent(i)),
];
