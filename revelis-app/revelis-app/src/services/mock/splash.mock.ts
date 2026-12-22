export interface SplashConfig {
  imageUrl: string | null;
  localImage: number | null;
  bgColor: string;
  tagline: string;
  duration: number;
}

export async function fetchSplashConfig(): Promise<SplashConfig> {
  // In production: const res = await fetch(`${API_BASE}/config/splash`); return res.json();
  await new Promise((r) => setTimeout(r, 80));
  return {
    imageUrl: null,
    // require() here (inside async fn) avoids Metro module-level parse issues
    localImage: require('../../../assets/splash-screen.png') as number,
    bgColor: '#000000',
    tagline: 'Events that match your vibe',
    duration: 2000,
  };
}
