import type { RefundRequest } from '@/types';
import type { IRefundService } from '../types';
import { mockRefundRequests, mockBookings } from './data';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

const refunds: RefundRequest[] = [...mockRefundRequests];

export class MockRefundService implements IRefundService {
  async requestRefund(
    bookingId: string,
    reason: string,
  ): Promise<RefundRequest> {
    await delay(300);
    const booking = mockBookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error(`Booking ${bookingId} not found`);

    const refund: RefundRequest = {
      id: `ref_${Date.now()}`,
      bookingId,
      amount: booking.totalAmount,
      reason,
      refundTo: 'wallet',
      status: 'requested',
      timeline: [
        { label: 'Refund Requested', date: new Date().toISOString(), completed: true },
        { label: 'Under Review', date: '', completed: false },
        { label: 'Processed', date: '', completed: false },
        { label: 'Credited', date: '', completed: false },
      ],
    };
    refunds.push(refund);
    return refund;
  }

  async getRefundStatus(refundId: string): Promise<RefundRequest> {
    await delay();
    const refund = refunds.find((r) => r.id === refundId);
    if (!refund) throw new Error(`Refund ${refundId} not found`);
    return { ...refund };
  }
}
