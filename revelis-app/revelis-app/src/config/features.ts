const FEATURES = {
  enableMockAuth: true,
  enableOfflineTickets: true,
  enableGarbaBuddy: true,
  enableAIPlanner: true,
  enableLiveMap: true,
  enableSOS: true,
  enableWallet: true,
  enableOrganizerMode: true,
  enableStories: true,
  enableBotDetection: true,
} as const;

export type FeatureFlag = keyof typeof FEATURES;

export default FEATURES;
