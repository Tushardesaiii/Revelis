import { useQuery } from '@tanstack/react-query';
import {
  paymentMethodsApi,
  type SupportedPaymentMethods,
} from '@/services/api/payment-methods.api';

const EMPTY: SupportedPaymentMethods = { netbanking: [], wallets: [], card: true, upi: true };

/**
 * Netbanking banks + wallet codes the gateway accepts.
 *
 * There is deliberately NO bundled fallback list. An offline/failed fetch yields
 * an empty list and the pickers say so; inventing bank codes to fill the gap
 * would just move the failure to payment time, where it costs the user a real
 * attempt. (The backend already serves a last-known-good list through gateway
 * outages, so an empty list here means the app can't reach OUR API.)
 *
 * Slow-moving data — cached for the session and refetchable via `refetch` from
 * the pickers' error state.
 */
export function usePaymentMethods() {
  const query = useQuery<SupportedPaymentMethods>({
    queryKey: ['payment-methods'],
    queryFn: () => paymentMethodsApi.get(),
    staleTime: 60 * 60 * 1000,
    gcTime: 6 * 60 * 60 * 1000,
    retry: 2,
  });
  return { methods: query.data ?? EMPTY, ...query };
}
