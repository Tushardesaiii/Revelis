import { apiRequest } from '@/lib/http/client';
import { ENDPOINTS } from '@/lib/http/endpoints';

// Platform-wide runtime config the app needs before a booking — currently the
// superadmin-set convenience fee so checkout can show the exact charged total.
export interface PlatformConfig {
  convenienceFeeBps: number;
  convenienceFeePercent: number;
  gstBps: number;
  gstPercent: number;
}

const DEFAULT_CONFIG: PlatformConfig = {
  convenienceFeeBps: 900,
  convenienceFeePercent: 9,
  gstBps: 1800,
  gstPercent: 18,
};

export const configApi = {
  async get(): Promise<PlatformConfig> {
    const data = await apiRequest<any>(ENDPOINTS.config.get, { method: 'GET', auth: false });
    return {
      convenienceFeeBps: Number(data?.convenienceFeeBps ?? DEFAULT_CONFIG.convenienceFeeBps),
      convenienceFeePercent: Number(data?.convenienceFeePercent ?? DEFAULT_CONFIG.convenienceFeePercent),
      gstBps: Number(data?.gstBps ?? DEFAULT_CONFIG.gstBps),
      gstPercent: Number(data?.gstPercent ?? DEFAULT_CONFIG.gstPercent),
    };
  },
};

/** Apply a basis-point rate to a rupee amount, mirroring the backend exactly:
 *  round in minor units (paise) then back to rupees. */
function applyBps(amount: number, bps: number): number {
  const amountMinor = Math.round(amount * 100);
  return Math.round((amountMinor * bps) / 10_000) / 100;
}

/** Convenience fee on the ticket subtotal. */
export function computeConvenienceFee(subtotal: number, bps: number): number {
  return applyBps(subtotal, bps);
}

/** GST on the ticket subtotal (same base as the convenience fee). */
export function computeGst(subtotal: number, bps: number): number {
  return applyBps(subtotal, bps);
}
