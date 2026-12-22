import type { Booking, Ticket } from '@/types';
import type { IBookingService } from '../types';
import { mockBookings, mockPassTypes, mockEvents, CURRENT_USER_ID } from './data';

const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

// Mutable store seeded from mock data
const bookings: Booking[] = [...mockBookings];

export class MockBookingService implements IBookingService {
  async createBooking(
    eventId: string,
    passes: Array<{ passTypeId: string; quantity: number }>,
    parking?: string,
  ): Promise<Booking> {
    await delay(300);

    const event = mockEvents.find((e) => e.id === eventId);
    if (!event) throw new Error(`Event ${eventId} not found`);

    const tickets: Ticket[] = passes.map((p) => {
      const pt = mockPassTypes.find((t) => t.id === p.passTypeId);
      // Mock flow: tolerate pass types that aren't in mock data — synthesize a
      // reasonable ticket from the id instead of failing the whole booking.
      const passName =
        pt?.name ??
        `${p.passTypeId.charAt(0).toUpperCase()}${p.passTypeId.slice(1)} Pass`;
      return {
        id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        eventId,
        userId: CURRENT_USER_ID,
        passType: pt?.id ?? p.passTypeId,
        passName,
        price: pt?.price ?? 0,
        quantity: p.quantity,
        gate: event.venue.gates[0] ?? 'Main',
        seat: 'Auto-assigned',
        parkingZone: parking ?? '',
        qrToken: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        isOfflineReady: false,
        bookingId: '', // set below
        status: 'active',
        createdAt: new Date().toISOString(),
      };
    });

    const totalAmount = tickets.reduce((s, t) => s + t.price * t.quantity, 0);

    const booking: Booking = {
      id: `b_${Date.now()}`,
      userId: CURRENT_USER_ID,
      eventId,
      tickets,
      totalAmount,
      walletUsed: 0,
      paymentMethod: 'upi',
      paymentStatus: 'completed',
      idempotencyKey: `idem_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    tickets.forEach((t) => { t.bookingId = booking.id; });
    bookings.push(booking);
    return booking;
  }

  async getBookingById(bookingId: string): Promise<Booking> {
    await delay();
    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error(`Booking ${bookingId} not found`);
    return booking;
  }

  async getUserBookings(userId: string): Promise<Booking[]> {
    await delay();
    return bookings.filter((b) => b.userId === userId);
  }

  async cancelBooking(bookingId: string): Promise<void> {
    await delay(300);
    const idx = bookings.findIndex((b) => b.id === bookingId);
    if (idx === -1) throw new Error(`Booking ${bookingId} not found`);
    bookings[idx].paymentStatus = 'refunded';
    bookings[idx].tickets.forEach((t) => { t.status = 'cancelled'; });
  }
}
