// Payment service against the authenticated consumer surface
// (/consumer/payments). Razorpay order creation + signature verification are
// proxied to the backend, which owns the secret and ledger postings.

import { apiRequest } from '@/lib/http/client';
import { ENDPOINTS } from '@/lib/http/endpoints';

export interface RazorpayOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  theme?: { color?: string };
  prefill?: { name?: string; email?: string; contact?: string };
  // Inventory reservation handle(s) for this order (comma-joined when a booking
  // spans multiple reservations). The backend's payment-verify step requires
  // these back to confirm the booking, so they must be threaded through to
  // `verify`. Sourced from the create-order response `notes`.
  reservationId?: string;
  reservationToken?: string;
  /** Echo of gateway notes — also passed into Custom UI so the payment entity carries them. */
  notes?: {
    bookingOrderId?: string;
    reservationIds?: string;
    reservationTokens?: string;
    eventTitle?: string;
  };
}

export interface RazorpaySignature {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/** Reservation handle passed back to verify so the backend can confirm. */
export interface ReservationHandle {
  reservationId?: string;
  reservationToken?: string;
}

export interface CheckoutInput {
  eventId: string;
  /** The specific event date the buyer picked (omit for single-date events). */
  eventDateId?: string;
  items: Array<{ ticketTypeId: string; quantity: number }>;
}

export interface CheckoutResult {
  bookingId: string;
  order: RazorpayOrder;
}

export interface IPaymentService {
  /** Single round trip: create the booking AND the Razorpay order together. */
  checkout(input: CheckoutInput): Promise<CheckoutResult>;
  createOrder(bookingId: string): Promise<RazorpayOrder>;
  verify(
    sig: RazorpaySignature,
    reservation?: ReservationHandle,
    contactEmail?: string,
  ): Promise<{ verified: boolean }>;
  checkoutWithCoins(bookingId: string): Promise<{ success: boolean; balance: number }>;
}

function mapOrder(data: any): RazorpayOrder {
  return {
    orderId: data?.orderId ?? data?.id,
    amount: Number(data?.amount ?? 0),
    currency: data?.currency ?? 'INR',
    keyId: data?.keyId ?? data?.key_id,
    theme: data?.theme,
    prefill: data?.prefill
      ? {
          name: data.prefill.name,
          email: data.prefill.email,
          contact: data.prefill.contact,
        }
      : undefined,
    reservationId: data?.notes?.reservationIds ?? data?.reservationIds ?? data?.notes?.reservationId,
    reservationToken: data?.notes?.reservationTokens ?? data?.reservationTokens ?? data?.notes?.reservationToken,
    notes: data?.notes
      ? {
          bookingOrderId: data.notes.bookingOrderId,
          reservationIds: data.notes.reservationIds ?? data.notes.reservationId,
          reservationTokens: data.notes.reservationTokens ?? data.notes.reservationToken,
          eventTitle: data.notes.eventTitle,
        }
      : undefined,
  };
}

export class ApiPaymentService implements IPaymentService {
  // Checkout/verify call Razorpay + several DB writes. A 20s default abort used
  // to fire while the server was still finishing — user saw "timed out", nothing
  // charged, but a booking/order was left behind. Give the hot path 60s.
  private static readonly PAYMENT_TIMEOUT_MS = 60_000;

  async checkout(input: CheckoutInput): Promise<CheckoutResult> {
    const data = await apiRequest<any>(ENDPOINTS.payments.checkout, {
      method: 'POST',
      timeoutMs: ApiPaymentService.PAYMENT_TIMEOUT_MS,
      body: {
        eventId: input.eventId,
        ...(input.eventDateId ? { eventDateId: input.eventDateId } : {}),
        items: input.items,
      },
    });
    return {
      bookingId: data?.booking?.id ?? data?.booking?.bookingId ?? '',
      order: mapOrder(data?.order ?? {}),
    };
  }

  async createOrder(bookingId: string): Promise<RazorpayOrder> {
    const data = await apiRequest<any>(ENDPOINTS.payments.createOrder, {
      method: 'POST',
      timeoutMs: ApiPaymentService.PAYMENT_TIMEOUT_MS,
      body: { bookingOrderId: bookingId },
    });
    return mapOrder(data);
  }

  async verify(
    sig: RazorpaySignature,
    reservation?: ReservationHandle,
    contactEmail?: string,
  ): Promise<{ verified: boolean }> {
    const data = await apiRequest<any>(ENDPOINTS.payments.verify, {
      method: 'POST',
      timeoutMs: ApiPaymentService.PAYMENT_TIMEOUT_MS,
      body: {
        ...sig,
        reservationId: reservation?.reservationId,
        reservationToken: reservation?.reservationToken,
        email: contactEmail && contactEmail.includes('@') ? contactEmail.trim() : undefined,
      },
    });
    return { verified: !!data?.verified };
  }

  async checkoutWithCoins(bookingId: string): Promise<{ success: boolean; balance: number }> {
    const data = await apiRequest<any>(ENDPOINTS.payments.checkoutWithCoins, {
      method: 'POST',
      timeoutMs: ApiPaymentService.PAYMENT_TIMEOUT_MS,
      body: { bookingOrderId: bookingId },
    });
    return {
      success: !!data.success,
      balance: parseFloat(data.balance || '0'),
    };
  }
}
