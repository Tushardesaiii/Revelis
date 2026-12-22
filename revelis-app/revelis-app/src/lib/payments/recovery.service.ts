import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'revelis:active_payment_session';

export interface PaymentSession {
  bookingId: string;
  orderId: string;
  reservationId?: string;
  reservationToken?: string;
  email?: string;
  eventId: string;
  eventName: string;
  eventPoster?: string;
  eventVenue?: string;
  eventCity?: string;
  eventVenueAddress?: string;
  eventVenueLat?: string;
  eventVenueLng?: string;
  eventVenueMapsUrl?: string;
  eventDate?: string;
  eventTime?: string;
  passName?: string;
  signature?: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  };
}

export class PaymentRecoveryService {
  static async saveActiveSession(session: PaymentSession): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch (e) {
      console.error('Failed to save active payment session:', e);
    }
  }

  static async getActiveSession(): Promise<PaymentSession | null> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) {
      console.error('Failed to retrieve active payment session:', e);
      return null;
    }
  }

  static async clearActiveSession(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.error('Failed to clear active payment session:', e);
    }
  }
}
