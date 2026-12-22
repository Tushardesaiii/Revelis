// Real backend implementation of IRefundService against the authenticated
// consumer surface (/consumer/refunds). Tenant-free; the tenant is resolved
// from the booking server-side.

import type { RefundRequest } from '@/types';
import type { IRefundService } from '../types';
import { apiRequest } from '@/lib/http/client';
import { mapRefund } from './mappers';
import { ENDPOINTS } from '@/lib/http/endpoints';

export class ApiRefundService implements IRefundService {
  async requestRefund(bookingId: string, reason: string, refundTo?: 'wallet' | 'original'): Promise<RefundRequest> {
    const raw = await apiRequest<any>(ENDPOINTS.refunds.root, {
      method: 'POST',
      body: { bookingId, reason, refundTo },
    });
    return mapRefund(raw);
  }

  async getRefundStatus(refundId: string): Promise<RefundRequest> {
    const raw = await apiRequest<any>(ENDPOINTS.refunds.detail(refundId), {
      method: 'GET',
    });
    return mapRefund(raw);
  }
}
