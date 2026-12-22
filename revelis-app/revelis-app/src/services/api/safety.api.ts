// Real backend implementation of ISafetyService.
//
// Trusted contacts persist to the consumer profile (tenant-free). Emergency SOS
// is event/tenant-scoped — it posts to /sos/emergency-alert (requires
// ENV.TENANT_SLUG so the x-tenant-slug header resolves the event's tenant).
// Live-location sharing still has no consumer-facing store — it throws
// NOT_IMPLEMENTED and is tracked under Pending Backend Requirements.

import type { SOSAlert, SOSType } from '@/types';
import type { ISafetyService } from '../types';
import { apiRequest } from '@/lib/http/client';
import { ApiError } from '@/lib/http/errors';
import { ENDPOINTS } from '@/lib/http/endpoints';

type TrustedContact = { name: string; relation?: string; phone: string };

// App SOS types → backend issue categories. The app's "general" maps to the
// backend "emergency" category used for the panic button.
const CATEGORY_FOR_TYPE: Record<string, string> = {
  medical: 'medical',
  security: 'security',
  harassment: 'harassment',
  lost: 'lost',
  general: 'emergency',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ApiSafetyService implements ISafetyService {
  async triggerSOS(userId: string, eventId: string, type: string): Promise<SOSAlert> {
    const issueCategory = CATEGORY_FOR_TYPE[type] ?? 'emergency';
    const res = await apiRequest<{ alert: any; notifiedContacts?: any[] }>(ENDPOINTS.safety.emergencyAlert, {
      method: 'POST',
      tenant: true,
      body: {
        // Only forward a real event UUID; the panic button may not carry one.
        eventId: UUID_RE.test(eventId) ? eventId : undefined,
        issueCategory,
        severity: 'critical',
      },
    });

    const alert = res?.alert ?? {};
    return {
      id: alert.id ?? `sos_${Date.now()}`,
      userId: alert.userId ?? userId,
      eventId: alert.eventId ?? eventId,
      type: (type as SOSType) ?? 'general',
      status: alert.status ?? 'active',
      location: {
        lat: alert.latitude != null ? Number(alert.latitude) : 0,
        lng: alert.longitude != null ? Number(alert.longitude) : 0,
      },
      trustedContacts: Array.isArray(res?.notifiedContacts)
        ? res.notifiedContacts.map((c: any) => c.phone).filter(Boolean)
        : [],
      createdAt: alert.createdAt ?? new Date().toISOString(),
    };
  }

  async getTrustedContacts(_userId: string): Promise<TrustedContact[]> {
    const rows = await apiRequest<any[]>(ENDPOINTS.safety.trustedContacts, { method: 'GET' });
    return Array.isArray(rows) ? rows : [];
  }

  async updateTrustedContacts(_userId: string, contacts: TrustedContact[]): Promise<void> {
    await apiRequest(ENDPOINTS.safety.trustedContacts, {
      method: 'PUT',
      body: { contacts },
    });
  }

  async shareLiveLocation(_userId: string, _contactIds: string[]): Promise<void> {
    throw new ApiError({
      code: 'NOT_IMPLEMENTED',
      message: 'Live location sharing is not available yet.',
      status: 501,
    });
  }
}
