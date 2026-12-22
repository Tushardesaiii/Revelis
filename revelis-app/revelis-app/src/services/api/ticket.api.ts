// Real backend implementation of ITicketService against the authenticated
// consumer surface (/consumer/tickets). Tenant-free; scoped to the buyer.

import type { Ticket } from '@/types';
import type { ITicketService } from '../types';
import { apiRequest } from '@/lib/http/client';
import { ApiError } from '@/lib/http/errors';
import { mapTicket } from './mappers';
import { ENDPOINTS } from '@/lib/http/endpoints';

export class ApiTicketService implements ITicketService {
  async getTicketsByBooking(bookingId: string): Promise<Ticket[]> {
    const rows = await apiRequest<any[]>(ENDPOINTS.tickets.list, {
      method: 'GET',
      query: { bookingId },
    });
    return (Array.isArray(rows) ? rows : []).map(mapTicket);
  }

  async getUserTickets(_userId: string): Promise<Ticket[]> {
    const rows = await apiRequest<any[]>(ENDPOINTS.tickets.list, { method: 'GET' });
    return (Array.isArray(rows) ? rows : []).map(mapTicket);
  }

  async enableOfflineMode(_ticketId: string): Promise<{ qrToken: string; expiresAt: string }> {
    // The issued ticket already carries a stable QR token; there is no separate
    // offline-token issuance endpoint yet (Pending Backend Requirements).
    throw new ApiError({
      code: 'NOT_IMPLEMENTED',
      message: 'Offline tickets are not available yet.',
      status: 501,
    });
  }

  async refreshQR(_ticketId: string): Promise<{ qrToken: string }> {
    // No QR-rotation endpoint exists (Pending Backend Requirements).
    throw new ApiError({
      code: 'NOT_IMPLEMENTED',
      message: 'Refreshing the ticket QR is not available yet.',
      status: 501,
    });
  }
}
