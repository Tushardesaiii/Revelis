const { withAndroidManifest } = require('@expo/config-plugins');

// Android 11+ hides other installed apps unless the manifest declares what we
// need to see. Without this the UPI app picker comes back empty and intent
// payments silently fail.
//
// The <intent> query at the bottom is the important one: it makes EVERY app that
// can handle `upi://pay` visible — GPay, PhonePe, BHIM, Slice, CRED, whatever
// the user actually has — without maintaining a package allowlist. The explicit
// packages are kept only as a fallback for the big names; supporting a new UPI
// app should not require editing this file.
module.exports = function withAndroidQueries(config) {
  return withAndroidManifest(config, (configMod) => {
    const androidManifest = configMod.modResults.manifest;
    
    if (!androidManifest.queries) {
      androidManifest.queries = [];
    }

    const packageNames = [
      'com.google.android.apps.nbu.paisa.user', // GPay
      'com.phonepe.app',                       // PhonePe
      'net.one97.paytm',                       // Paytm
      'in.org.npci.upiapp',                     // BHIM
      'in.amazon.mShop.android.shopping'        // Amazon Pay
    ];

    packageNames.forEach((pkg) => {
      const alreadyExists = androidManifest.queries.some(
        (queryNode) =>
          queryNode.package &&
          queryNode.package.some((p) => p.$ && p.$['android:name'] === pkg)
      );

      if (!alreadyExists) {
        androidManifest.queries.push({
          package: [{ $: { 'android:name': pkg } }]
        });
      }
    });

    // Anything that can handle a UPI intent — this is what surfaces Slice, CRED,
    // Navi and the rest that aren't in the list above.
    const hasUpiIntent = androidManifest.queries.some(
      (queryNode) =>
        queryNode.intent &&
        queryNode.intent.some(
          (i) => i.data && i.data.some((d) => d.$ && d.$['android:scheme'] === 'upi')
        )
    );

    if (!hasUpiIntent) {
      androidManifest.queries.push({
        intent: [
          {
            action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
            data: [{ $: { 'android:scheme': 'upi', 'android:host': 'pay' } }]
          }
        ]
      });
    }

    return configMod;
  });
};
