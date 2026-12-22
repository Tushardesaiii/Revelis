// Real backend implementation of IBookingService against the authenticated
// consumer surface (/consumer/bookings). Tenant is resolved server-side from the
// event/booking, so no tenant header is required.

import type { Booking, Ticket } from '@/types';
import type { IBookingService } from '../types';
import { apiRequest } from '@/lib/http/client';
import { ApiError } from '@/lib/http/errors';
import { mapBooking, mapTicket } from './mappers';
import { ENDPOINTS } from '@/lib/http/endpoints';

export class ApiBookingService implements IBookingService {
  async createBooking(
    eventId: string,
    passes: Array<{ passTypeId: string; quantity: number }>,
    _parking?: string,
  ): Promise<Booking> {
    // Parking add-ons have no backend representation yet (Pending P10) — ignored.
    const order = await apiRequest<any>(ENDPOINTS.bookings.root, {
      method: 'POST',
      body: {
        eventId,
        items: passes
          .filter((p) => p.quantity > 0)
          .map((p) => ({ ticketTypeId: p.passTypeId, quantity: p.quantity })),
      },
    });
    return mapBooking(order);
  }

  async getBookingById(bookingId: string): Promise<Booking> {
    const order = await apiRequest<any>(
      ENDPOINTS.bookings.detail(bookingId),
      { method: 'GET' },
    );
    const booking = mapBooking(order);
    try {
      const ticketRows = await apiRequest<any[]>(ENDPOINTS.tickets.list, {
        method: 'GET',
        query: { bookingId: booking.id },
      });
      booking.tickets = (Array.isArray(ticketRows) ? ticketRows : []).map(mapTicket);
    } catch {
      // Tickets are issued after payment; absence is not an error.
    }
    return booking;
  }

  async getUserBookings(_userId: string): Promise<Booking[]> {
    // The server scopes to the authenticated buyer; userId is implicit.
    const rows = await apiRequest<any[]>(ENDPOINTS.bookings.root, { method: 'GET' });
    const bookings = (Array.isArray(rows) ? rows : []).map(mapBooking);

    // Attach issued tickets in a single round-trip, grouped by booking.
    try {
      const ticketRows = await apiRequest<any[]>(ENDPOINTS.tickets.list, { method: 'GET' });
      const byBooking = new Map<string, Ticket[]>();
      for (const raw of Array.isArray(ticketRows) ? ticketRows : []) {
        const ticket = mapTicket(raw);
        const list = byBooking.get(ticket.bookingId) ?? [];
        list.push(ticket);
        byBooking.set(ticket.bookingId, list);
      }
      return bookings.map((b) => ({ ...b, tickets: byBooking.get(b.id) ?? [] }));
    } catch {
      return bookings;
    }
  }

  async cancelBooking(_bookingId: string): Promise<void> {
    // No consumer cancellation endpoint yet (Pending Backend Requirements).
    throw new ApiError({
      code: 'NOT_IMPLEMENTED',
      message: 'Cancelling a booking from the app is not available yet.',
      status: 501,
    });
  }
}
