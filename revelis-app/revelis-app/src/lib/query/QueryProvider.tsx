// App-wide TanStack Query provider with offline cache persistence.
//
// The query cache is mirrored to AsyncStorage, so server data the user has
// already seen is available instantly on next launch and while offline — it
// hydrates from disk, then revalidates in the background once online.

import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { queryClient } from './queryClient';

const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'revelis:rq-cache',
  throttleTime: 1000,
});

const ONE_DAY = 24 * 60 * 60 * 1000;

export function QueryProvider({ children }: { children: React.ReactNode }) {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: ONE_DAY,
        // Bump when query shapes change — or when stale on-disk data would
        // contradict the backend — to force every install to re-fetch. Bumped to
        // v2 so caches holding artists that have since been deleted in the admin
        // dashboard are discarded instead of resurfacing for up to maxAge.
        buster: 'v2',
        dehydrateOptions: {
          // Only persist successfully-fetched queries; never cache errors.
          shouldDehydrateQuery: (query) => query.state.status === 'success',
        },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
