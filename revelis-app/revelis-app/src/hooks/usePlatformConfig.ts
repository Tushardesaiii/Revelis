import { useQuery } from '@tanstack/react-query';
import { configApi, type PlatformConfig } from '@/services/api/config.api';

const FALLBACK: PlatformConfig = {
  convenienceFeeBps: 900,
  convenienceFeePercent: 9,
  gstBps: 1800,
  gstPercent: 18,
};

// Platform runtime config (convenience fee, …). Cached for the session; falls
// back to the default 9% so checkout always has a value to display.
export function usePlatformConfig() {
  const query = useQuery<PlatformConfig>({
    queryKey: ['platform-config'],
    queryFn: () => configApi.get(),
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
  return { config: query.data ?? FALLBACK, ...query };
}
