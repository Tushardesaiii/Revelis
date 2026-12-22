import type { RazorpaySignature } from '@/services/api/payment.api';

export interface PaymentParams {
  key: string;
  amount: number;
  currency: string;
  orderId: string;
  name: string;
  description: string;
  prefill: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  /** Echoed onto the Razorpay payment entity (webhook recovery). */
  notes?: Record<string, string>;
  method: 'upi' | 'card' | 'netbanking' | 'wallet';
  /** UPI is intent-only: the package of an installed app the SDK discovered.
   *  There is no `vpa` / collect flow — we never ask a user to type a UPI ID. */
  upiAppPackage?: string;
  bank?: string;
  wallet?: string;
  card?: {
    number: string;
    name: string;
    expiryMonth: string;
    expiryYear: string;
    cvv: string;
  };
}

export interface IPaymentProvider {
  initialize(key: string): Promise<void>;
  /** Installed UPI apps, each with its own on-device icon. */
  getInstalledUpiApps(): Promise<
    Array<{ appName: string; packageName: string; iconUri?: string }>
  >;
  executePayment(params: PaymentParams): Promise<RazorpaySignature>;
}
