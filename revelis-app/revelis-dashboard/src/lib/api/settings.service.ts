import { apiRequest } from "./client";
import { ENDPOINTS } from "./endpoints";

// Global, superadmin-only platform configuration (lives under /platform/*).
// Currently the single convenience fee charged on every booking across the app.

export interface PlatformSettings {
  convenienceFeeBps: number;
  /** The convenience fee as a human percentage (e.g. 9 for 9%). */
  convenienceFeePercent: number;
  gstBps: number;
  /** GST as a human percentage (e.g. 18 for 18%). */
  gstPercent: number;
  updatedAt: string | null;
}

export interface PlatformSettingsUpdate {
  convenienceFeePercent?: number;
  gstPercent?: number;
}

export const settingsService = {
  get(): Promise<PlatformSettings> {
    return apiRequest<PlatformSettings>(ENDPOINTS.settings.platform);
  },

  update(input: PlatformSettingsUpdate): Promise<PlatformSettings> {
    return apiRequest<PlatformSettings>(ENDPOINTS.settings.platform, {
      method: "PUT",
      body: input,
    });
  },
};
