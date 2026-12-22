import { useCallback, useState } from 'react';

interface RefreshControl {
  refreshing: boolean;
  onRefresh: () => void;
}

export function useRefreshControl(
  fetchFn: () => Promise<void>,
): RefreshControl {
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchFn().finally(() => setRefreshing(false));
  }, [fetchFn]);

  return { refreshing, onRefresh };
}
