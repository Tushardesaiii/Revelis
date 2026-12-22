import { create } from 'zustand';
import type { Booking } from '@/types';
import { bookingService } from '@/services';

interface SelectedPass {
  passTypeId: string;
  quantity: number;
}

interface BookingState {
  currentBooking: Booking | null;
  bookings: Booking[];
  /** True only during the first bookings fetch (no cached list yet). */
  isLoadingBookings: boolean;
  selectedPasses: SelectedPass[];
  selectedParking: string | null;
  paymentMethod: string;
  isProcessing: boolean;
  error: string | null;
  /** ISO start datetime of the chosen occurrence (for display). */
  selectedDate: string | null;
  /** Backend id of the chosen event date, sent with the booking. */
  selectedDateId: string | null;
}

interface BookingActions {
  selectPass: (passTypeId: string, quantity: number) => void;
  removePass: (passTypeId: string) => void;
  setParking: (parkingZoneId: string | null) => void;
  setPaymentMethod: (method: string) => void;
  createBooking: (eventId: string) => Promise<Booking>;
  fetchBookings: (userId: string) => Promise<void>;
  clearBooking: () => void;
  clearError: () => void;
  setSelectedDate: (date: string | null, dateId?: string | null) => void;
  /** Full wipe INCLUDING the fetched `bookings` list — unlike `clearBooking`,
   *  which intentionally keeps it so the tickets tab survives a checkout reset.
   *  Called on logout/session-expiry so account B never sees account A's tickets. */
  reset: () => void;
}

const initialState: BookingState = {
  currentBooking: null,
  bookings: [],
  isLoadingBookings: false,
  selectedPasses: [],
  selectedParking: null,
  paymentMethod: 'upi',
  isProcessing: false,
  error: null,
  selectedDate: null,
  selectedDateId: null,
};

export const useBookingStore = create<BookingState & BookingActions>()(
  (set, get) => ({
    ...initialState,

    clearError: () => set({ error: null }),

    selectPass: (passTypeId, quantity) => {
      const { selectedPasses } = get();
      const existing = selectedPasses.findIndex(
        (p) => p.passTypeId === passTypeId,
      );
      if (existing >= 0) {
        const updated = [...selectedPasses];
        updated[existing] = { passTypeId, quantity };
        set({ selectedPasses: updated });
      } else {
        set({ selectedPasses: [...selectedPasses, { passTypeId, quantity }] });
      }
    },

    removePass: (passTypeId) => {
      set({
        selectedPasses: get().selectedPasses.filter(
          (p) => p.passTypeId !== passTypeId,
        ),
      });
    },

    setParking: (parkingZoneId) => {
      set({ selectedParking: parkingZoneId });
    },

    setPaymentMethod: (method) => {
      set({ paymentMethod: method });
    },

    createBooking: async (eventId) => {
      const { selectedPasses, selectedParking } = get();
      set({ isProcessing: true, error: null });
      try {
        const booking = await bookingService.createBooking(
          eventId,
          selectedPasses,
          selectedParking ?? undefined,
        );
        set({ currentBooking: booking, bookings: [booking, ...get().bookings] });
        return booking;
      } catch (e: any) {
        set({ error: e?.message || 'Failed to create booking' });
        throw e;
      } finally {
        set({ isProcessing: false });
      }
    },

    fetchBookings: async (userId: string) => {
      // Surface a loading state only on the first fetch — once we have a cached
      // list, a refetch keeps the existing tickets on screen (no skeleton flash).
      if (get().bookings.length === 0) set({ isLoadingBookings: true });
      try {
        const bookings = await bookingService.getUserBookings(userId);
        set({ bookings });
      } catch (e: any) {
        set({ error: e?.message || 'Failed to fetch bookings' });
      } finally {
        set({ isLoadingBookings: false });
      }
    },

    clearBooking: () => {
      set({ ...initialState, bookings: get().bookings });
    },

    reset: () => set({ ...initialState }),

    setSelectedDate: (date, dateId) =>
      set({ selectedDate: date, ...(dateId !== undefined ? { selectedDateId: dateId } : {}) }),
  }),
);
