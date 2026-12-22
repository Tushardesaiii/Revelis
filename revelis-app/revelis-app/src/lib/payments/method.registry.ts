import type { ComponentType } from 'react';
import type { PaymentParams } from './payment.provider';
import { CreditCard, Landmark, Wallet, Coins } from 'lucide-react-native';
import { COINS_LABEL, coinsForAmount, hasEnoughCoins } from '@/lib/coins';

export interface PaymentMethodConfig {
  id: 'upi' | 'card' | 'netbanking' | 'wallet' | 'coins';
  title: string;
  icon: ComponentType<{ size?: number; color?: string }>;
  supported: () => boolean;
  validate: (inputs: any) => string | null;
  buildPayload: (inputs: any, baseOpts: any) => Partial<PaymentParams>;
  analyticsMetadata: Record<string, any>;
}

export class PaymentMethodRegistry {
  private static methods = new Map<string, PaymentMethodConfig>();

  static register(config: PaymentMethodConfig) {
    this.methods.set(config.id, config);
  }

  static get(id: string): PaymentMethodConfig | undefined {
    return this.methods.get(id);
  }

  static getAll(): PaymentMethodConfig[] {
    return Array.from(this.methods.values());
  }
}

// ── Register Default Payment Methods ──────────────────────────────────────────

// 1. UPI Payment Method Config
PaymentMethodRegistry.register({
  id: 'upi',
  title: 'Pay via UPI',
  icon: Landmark,
  supported: () => true,
  // UPI is intent-only: the user picks an app they actually have installed and
  // we hand off to it. There is no UPI-ID (VPA collect) path — typing an
  // address is the worst part of paying by UPI, and the app list makes it
  // unnecessary.
  validate: (inputs: any) => {
    const targetApp = inputs.installedUpiApps?.find(
      (app: any) => app.id === inputs.selectedUpiApp,
    );
    if (!targetApp?.packageName) {
      return 'Please choose a UPI app to pay with.';
    }
    return null;
  },
  buildPayload: (inputs: any, baseOpts: any) => {
    const targetApp = inputs.installedUpiApps?.find(
      (app: any) => app.id === inputs.selectedUpiApp,
    );
    // The package MUST be one the SDK itself discovered — Razorpay validates it
    // against that list and rejects anything else. A hardcoded fallback map used
    // to live here, which could send a package for an app that isn't installed.
    return {
      method: 'upi',
      upiAppPackage: targetApp?.packageName,
    } as Partial<PaymentParams>;
  },
  analyticsMetadata: { channel: 'UPI' },
});

// 2. Credit/Debit Card Config
PaymentMethodRegistry.register({
  id: 'card',
  title: 'Credit / Debit Card',
  icon: CreditCard,
  supported: () => true,
  validate: (inputs: any) => {
    if (!inputs.cardNumber || !inputs.cardExpiry || !inputs.cardCvv || !inputs.cardName) {
      return 'Please fill in all card details.';
    }
    const expiryParts = inputs.cardExpiry.split('/');
    if (expiryParts.length !== 2) {
      return 'Invalid card expiry date. Format must be MM/YY.';
    }
    return null;
  },
  buildPayload: (inputs: any, baseOpts: any) => {
    const cleanNum = inputs.cardNumber.replace(/\s+/g, '');
    const expiryParts = inputs.cardExpiry.split('/');
    return {
      method: 'card',
      card: {
        number: cleanNum,
        name: inputs.cardName,
        expiryMonth: expiryParts[0].trim(),
        expiryYear: expiryParts[1].trim(),
        cvv: inputs.cardCvv,
      },
    };
  },
  analyticsMetadata: { channel: 'CARD' },
});

// 3. Net Banking Config
PaymentMethodRegistry.register({
  id: 'netbanking',
  title: 'Net Banking',
  icon: Landmark,
  supported: () => true,
  validate: (inputs: any) => {
    if (!inputs.selectedBank) {
      return 'Please select a bank to proceed.';
    }
    return null;
  },
  buildPayload: (inputs: any, baseOpts: any) => {
    return {
      method: 'netbanking',
      bank: inputs.selectedBank,
    };
  },
  analyticsMetadata: { channel: 'NETBANKING' },
});

// 4. Wallet Config
PaymentMethodRegistry.register({
  id: 'wallet',
  title: 'Wallets',
  icon: Wallet,
  supported: () => true,
  validate: (inputs: any) => {
    if (!inputs.selectedWallet) {
      return 'Please select a wallet to proceed.';
    }
    return null;
  },
  buildPayload: (inputs: any, baseOpts: any) => {
    return {
      method: 'wallet',
      wallet: inputs.selectedWallet,
    };
  },
  analyticsMetadata: { channel: 'WALLET' },
});

// 5. Coins Config
PaymentMethodRegistry.register({
  id: 'coins',
  title: COINS_LABEL,
  icon: Coins,
  supported: () => true,
  // Mirrors the server's own check in checkoutWithCoins. Coins are 1:1 with
  // rupees, so the wallet balance is compared straight against the rupee total.
  validate: (inputs: any) => {
    if (!hasEnoughCoins(inputs.walletBalance, coinsForAmount(inputs.totalAmount))) {
      return `Not enough ${COINS_LABEL} for this booking. Add coins to your wallet to continue.`;
    }
    return null;
  },
  // Coins never reach the gateway: checkout settles them server-side via
  // /consumer/checkout/coins and returns before buildPayload is ever consulted.
  // Kept only to satisfy the registry's shape.
  buildPayload: () => ({}),
  analyticsMetadata: { channel: 'COINS' },
});
