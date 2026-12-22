import type { Ticket } from '@/types';
import type { ITicketService } from '../types';
import { mockTickets, mockBookings } from './data';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

export class MockTicketService implements ITicketService {
  async getTicketsByBooking(bookingId: string): Promise<Ticket[]> {
    await delay();
    return mockTickets.filter((t) => t.bookingId === bookingId);
  }

  async getUserTickets(userId: string): Promise<Ticket[]> {
    await delay();
    const userBookingIds = mockBookings
      .filter((b) => b.userId === userId)
      .map((b) => b.id);
    return mockTickets.filter((t) => userBookingIds.includes(t.bookingId));
  }

  async enableOfflineMode(
    ticketId: string,
  ): Promise<{ qrToken: string; expiresAt: string }> {
    await delay(200);
    const ticket = mockTickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error(`Ticket ${ticketId} not found`);

    ticket.isOfflineReady = true;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    return { qrToken: ticket.qrToken, expiresAt };
  }

  async refreshQR(ticketId: string): Promise<{ qrToken: string }> {
    await delay();
    const ticket = mockTickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error(`Ticket ${ticketId} not found`);

    ticket.qrToken = `qr_${ticketId}_${Date.now()}`;
    return { qrToken: ticket.qrToken };
  }
}
