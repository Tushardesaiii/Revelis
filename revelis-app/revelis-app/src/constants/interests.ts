// Single source of truth for the "liked categories" a user picks during
// onboarding (interest-dna.tsx) and can edit later (both interest-dna.tsx in
// edit mode and edit-profile.tsx). The home feed's category tabs are also
// driven directly from this list so the tabs a user sees always match what
// they picked. This is also the same taxonomy organizers pick from when
// creating an event in the dashboard (served via GET /public/categories) —
// mirrored here (by id/label) because onboarding needs it instantly and
// offline, before any network call resolves. Canonical source:
// backend/src/constants/categories.ts — keep both in sync.
export interface InterestOption {
  id: string;
  label: string;
}

export const INTEREST_OPTIONS: InterestOption[] = [
  { id: 'concerts', label: 'Concerts' },
  // Garba is the single Navratri/Dandiya/Raas category (merged — same thing,
  // different names). Its aliases below keep older Navratri/Dandiya events in it.
  { id: 'garba', label: 'Garba' },
  { id: 'comedy', label: 'Comedy' },
  { id: 'movies', label: 'Movies' },
  { id: 'sports', label: 'Sports' },
  { id: 'nightlife', label: 'Nightlife' },
  { id: 'theatre', label: 'Theatre' },
  { id: 'food', label: 'Food Events' },
  { id: 'art', label: 'Art & Culture' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'wellness', label: 'Wellness' },
  { id: 'openmic', label: 'Open Mic' },
  { id: 'workshops', label: 'Workshops' },
  { id: 'fashion', label: 'Fashion' },
  { id: 'kidsfamily', label: 'Kids & Family' },
  { id: 'networking', label: 'Networking' },
];

export function interestLabel(id: string): string {
  return INTEREST_OPTIONS.find((o) => o.id === id)?.label ?? id;
}

// Onboarding interests (fixed ids) → keywords we look for in the free-form
// backend category names. Lets us match e.g. interest "garba" to a "Navratri"
// category so a user's picks surface the right events in their tab.
const INTEREST_ALIASES: Record<string, string[]> = {
  concerts: ['concert', 'music', 'live', 'gig', 'band', 'dj'],
  garba: ['garba', 'raas', 'navratri', 'navratra', 'dandiya', 'dandiya raas'],
  comedy: ['comedy', 'standup', 'stand up', 'humor'],
  movies: ['movie', 'film', 'cinema', 'screening'],
  sports: ['sport', 'match', 'tournament', 'cricket', 'football'],
  nightlife: ['nightlife', 'party', 'club', 'rave'],
  theatre: ['theatre', 'theater', 'play', 'drama'],
  food: ['food', 'culinary', 'dining', 'cuisine'],
  art: ['art', 'culture', 'exhibition', 'gallery'],
  gaming: ['gaming', 'game', 'esport'],
  wellness: ['wellness', 'yoga', 'meditation', 'fitness'],
  openmic: ['open mic', 'openmic', 'poetry', 'slam'],
  workshops: ['workshop', 'masterclass', 'bootcamp', 'training'],
  fashion: ['fashion', 'runway', 'style', 'apparel'],
  kidsfamily: ['kids', 'family', 'children'],
  networking: ['networking', 'meetup', 'mixer', 'conference'],
};

const normalizeCat = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// Does a free-form category name correspond to a given onboarding interest id?
export function categoryMatchesInterest(categoryName: string, interestId: string): boolean {
  const cat = normalizeCat(categoryName);
  if (!cat) return false;
  const aliases = INTEREST_ALIASES[interestId] ?? [interestId];
  return aliases.some((a) => {
    const n = normalizeCat(a);
    return n.length > 0 && (cat.includes(n) || n.includes(cat));
  });
}
