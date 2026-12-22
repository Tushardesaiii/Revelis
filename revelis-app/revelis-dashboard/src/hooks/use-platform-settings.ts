"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { settingsService, type PlatformSettings, type PlatformSettingsUpdate } from "@/lib/api";

const KEY = ["platform-settings"] as const;

export function usePlatformSettings() {
  return useQuery<PlatformSettings>({
    queryKey: KEY,
    queryFn: () => settingsService.get(),
  });
}

export function useUpdatePlatformSettings() {
  const qc = useQueryClient();
  return useMutation<PlatformSettings, Error, PlatformSettingsUpdate>({
    // arg = { convenienceFeePercent?, gstPercent? }
    mutationFn: (input) => settingsService.update(input),
    onSuccess: (data) => qc.setQueryData(KEY, data),
  });
}
