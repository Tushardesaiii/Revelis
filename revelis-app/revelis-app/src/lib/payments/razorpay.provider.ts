import { NativeModules } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { IPaymentProvider, PaymentParams } from './payment.provider';
import type { RazorpaySignature } from '@/services/api/payment.api';

export interface InstalledUpiApp {
  appName: string;
  packageName: string;
  /** Renderable icon for the app: a base64 data URI, or a remote logo URL. */
  iconUri?: string;
}

/** Prefer the device's own copy of the app icon; fall back to Razorpay's CDN. */
function toIconUri(iconBase64?: string, appLogo?: string): string | undefined {
  if (iconBase64) {
    // The SDK hands over bare base64; some builds already include the prefix.
    return iconBase64.startsWith('data:') ? iconBase64 : `data:image/png;base64,${iconBase64}`;
  }
  return appLogo || undefined;
}

/** True when the JS is running inside the Expo Go sandbox app, which cannot
 *  load ANY custom native module (the Razorpay Custom UI SDK included). Payments
 *  only work in the dev-client / standalone build. */
export function isExpoGo(): boolean {
  return (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo'
  );
}

/** Resolve the native module or throw a message that names the ACTUAL reason.
 *  In Expo Go the module is always absent — the fix is to run the dev build,
 *  not to touch payment code. Distinguishing the two ends a very common
 *  wild-goose chase where "native module not available" is read as a code bug
 *  when it just means the app is running in the wrong runtime. */
function requireNativeModule() {
  const mod = NativeModules.RazorpayCustomui;
  if (mod) return require('react-native-customui').default;
  if (isExpoGo()) {
    throw new Error(
      'Payments don’t work in Expo Go. Open the app from your dev-client build (the APK from `eas build --profile development` or `expo run:android`), not the Expo Go app.',
    );
  }
  throw new Error(
    'Razorpay Custom UI native module is not available in this build. Rebuild the dev client (`eas build --profile development`) so the native module is linked.',
  );
}

export class RazorpayCustomProvider implements IPaymentProvider {
  async initialize(key: string): Promise<void> {
    const RazorpayCheckout = requireNativeModule();
    // NOTE: the SDK's `initRazorpay` returns a Promise that never resolves
    // (it omits resolve()), so we must NOT await it or the flow hangs. It only
    // seeds the module-level Razorpay instance used by helper methods; the
    // actual `open()` payment flow self-initializes from `key_id`.
    RazorpayCheckout.initRazorpay(key);
  }

  async getInstalledUpiApps(): Promise<InstalledUpiApp[]> {
    // Silent no-op when the native module is absent (e.g. Expo Go): the checkout
    // screen shows UPI as unavailable, and the real "you're in the wrong
    // runtime" message surfaces at pay time via requireNativeModule().
    if (!NativeModules.RazorpayCustomui) {
      return [];
    }
    const RazorpayCheckout = require('react-native-customui').default;
    try {
      // react-native-customui v2.x uses a Node-style callback, NOT a Promise.
      // Wrapping it here so the rest of the codebase can await it cleanly.
      // The callback receives either a bare array or { data: [...] } depending
      // on the SDK version — we normalise both shapes below.
      const rawApps = await new Promise<any>((resolve) => {
        RazorpayCheckout.getAppsWhichSupportUPI((apps: any) => resolve(apps));
      });
      if (!rawApps) {
        return [];
      }
      // The native module emits `{ data: [{ appName, packageName, ... }] }`.
      // Normalise both the wrapped and bare-array shapes.
      const list = Array.isArray(rawApps)
        ? rawApps
        : Array.isArray(rawApps.data)
          ? rawApps.data
          : null;
      if (list) {
        return list
          .map((app: any) => ({
            appName: app.appName || app.name || '',
            packageName: app.packageName || app.upi_app_package_name || '',
            // The app's genuine launcher icon, straight off the device's
            // PackageManager — this is why the picker never needs a bundled
            // (and inevitably outdated) copy of anyone's logo. Razorpay's CDN
            // logo is the fallback when the device doesn't hand one over.
            iconUri: toIconUri(app.iconBase64, app.appLogo),
          }))
          .filter((app: InstalledUpiApp) => !!app.packageName);
      }
    } catch (error) {
      console.warn('Error fetching UPI apps from Razorpay Custom UI SDK:', error);
    }
    return [];
  }

  async executePayment(params: PaymentParams): Promise<RazorpaySignature> {
    const RazorpayCheckout = requireNativeModule();

    // `open()` is self-contained — the native RazorpayPaymentActivity builds its
    // own Razorpay instance from `key_id`, so we deliberately do NOT block on
    // `initialize()` here (its underlying promise never resolves; see above).

    // Razorpay's custom-UI `submit` expects a flat payload with `email` and
    // `contact` at the TOP LEVEL (not nested under `prefill`, which is a
    // hosted-checkout-only concept). Both are mandatory — a missing contact
    // fails server-side validation before the payment app ever opens.
    const contactDigits = String(params.prefill?.contact || '').replace(/\D/g, '');
    const email =
      (params.prefill?.email && params.prefill.email.includes('@')
        ? params.prefill.email
        : '') ||
      (contactDigits ? `${contactDigits}@users.revelis.app` : 'guest@users.revelis.app');

    const payload: any = {
      key_id: params.key,
      amount: params.amount,
      currency: params.currency,
      order_id: params.orderId,
      description: params.description,
      email,
      contact: contactDigits,
      method: params.method,
    };

    // Notes on the payment entity are what webhooks see. Keep them in sync with
    // the order notes the backend already stored at createOrder time.
    if (params.notes) {
      for (const [key, value] of Object.entries(params.notes)) {
        if (value == null || value === '') continue;
        payload[`notes[${key}]`] = String(value).slice(0, 256);
      }
    }

    if (params.method === 'upi') {
      // Intent only — opens the chosen UPI app (GPay/PhonePe/Slice/…) directly.
      // The collect flow (pushing a request to a typed-in VPA) was removed
      // along with the UPI-ID field: the package must come from the SDK's own
      // discovery anyway, so there is nothing for a user to type.
      payload.upi_app_package_name = params.upiAppPackage;
      payload['_[flow]'] = 'intent';
    } else if (params.method === 'card' && params.card) {
      // Card fields must be bracket-keyed for the Razorpay SDK's `submit`.
      payload['card[number]'] = params.card.number;
      payload['card[name]'] = params.card.name;
      payload['card[expiry_month]'] = params.card.expiryMonth;
      payload['card[expiry_year]'] = params.card.expiryYear;
      payload['card[cvv]'] = params.card.cvv;
    } else if (params.method === 'netbanking' && params.bank) {
      payload.bank = params.bank;
    } else if (params.method === 'wallet' && params.wallet) {
      payload.wallet = params.wallet;
    }

    const result = await RazorpayCheckout.open(payload);
    return {
      razorpay_order_id: result.razorpay_order_id,
      razorpay_payment_id: result.razorpay_payment_id,
      razorpay_signature: result.razorpay_signature,
    };
  }
}
