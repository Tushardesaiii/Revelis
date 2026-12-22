declare module 'react-native-customui' {
  export interface RazorpaySuccessResponse {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }

  export interface UpiApp {
    appName: string;
    packageName: string;
    /**
     * The installed app's own launcher icon, read off the device's
     * PackageManager and handed over as base64 (no data: prefix).
     *
     * This is THE source for UPI app icons: it's the genuine GPay / PhonePe /
     * Slice icon from the app itself, so it can never be a lookalike and never
     * goes stale when a brand rebrands. Nothing to bundle, nothing to license.
     */
    iconBase64?: string;
    /** Razorpay's CDN logo for the app. Fallback when iconBase64 is absent. */
    appLogo?: string;
  }

  const RazorpayCheckout: {
    initRazorpay(key: string): void;
    /**
     * react-native-customui v2.x uses a Node-style callback, NOT a Promise.
     * The callback receives either a bare array of UpiApp objects or
     * { data: UpiApp[] } depending on the SDK version.
     * Use the Promise wrapper in razorpay.provider.ts — never call this directly.
     */
    getAppsWhichSupportUPI(callback: (apps: UpiApp[] | { data: UpiApp[] }) => void): void;
    open(options: any): Promise<RazorpaySuccessResponse>;
  };

  export default RazorpayCheckout;
}
