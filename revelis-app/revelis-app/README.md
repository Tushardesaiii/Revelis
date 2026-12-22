# Revelis

AI-powered event discovery and booking platform. Garba, concerts, comedy, festivals -- matched to your interests.

---

## Tech Stack

- **Mobile**: React Native (Expo SDK 51+), TypeScript, Expo Router
- **State**: Zustand
- **UI**: React Native Reanimated, Gesture Handler, BlurView, Linear Gradient
- **Backend**: Supabase (Auth, PostgreSQL, Realtime, Storage, Edge Functions)
- **Payments**: Razorpay React Native SDK
- **Analytics**: Console logger (Mixpanel/Amplitude planned)
- **CI/CD**: GitHub Actions + EAS Build
- **Monitoring**: Sentry

---

## Prerequisites

- Node.js 20+
- npm 10+ or yarn 4+
- Expo CLI (`npm install -g expo-cli`)
- EAS CLI (`npm install -g eas-cli`)
- Xcode 16+ (iOS development, macOS only)
- Android Studio Hedgehog+ (Android development)
- Supabase CLI (`npm install -g supabase`)
- Redis (local development, optional)

---

## Install Dependencies

```bash
cd revelis-app
npm install
```

---

## Environment Setup

Create `.env.local` in the `revelis-app` directory:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
EXPO_PUBLIC_API_URL=http://localhost:3000
EXPO_PUBLIC_RAZORPAY_KEY_ID=rzp_test_xxxxx
EXPO_PUBLIC_SENTRY_DSN=https://xxx@sentry.io/xxx
EXPO_PUBLIC_POSTHOG_KEY=phc_xxxxx
EXPO_PUBLIC_USE_MOCK=true
```

Set `EXPO_PUBLIC_USE_MOCK=true` to run with mock data (no backend required).

---

## Running the App

### iOS (Simulator)

```bash
cd revelis-app
npx expo run:ios
```

Requires macOS with Xcode installed. First run will build the native project.

### Android (Emulator)

```bash
cd revelis-app
npx expo run:android
```

Requires Android Studio with an emulator configured.

### Expo Go (Quick Preview)

```bash
cd revelis-app
npx expo start
```

Scan QR code with Expo Go app. Limited: native modules (Razorpay, BlurView) not available in Expo Go.

---

## Backend Setup

### Local Supabase

```bash
cd revelis-backend
npx supabase init
npx supabase start
```

This starts a local Supabase instance with PostgreSQL, Auth, Storage, and Realtime.

### Apply Schema

```bash
npx supabase db reset
# Or manually:
psql -h localhost -p 54322 -U postgres -d postgres -f supabase/schema.sql
psql -h localhost -p 54322 -U postgres -d postgres -f supabase/seed.sql
```

### Edge Functions (if applicable)

```bash
npx supabase functions serve
```

---

## Mock Mode vs API Mode

The app supports two modes controlled by `EXPO_PUBLIC_USE_MOCK`:

| Mode | Value | Description |
|------|-------|-------------|
| Mock | `true` | All data from local mock services. No network calls. |
| API | `false` | All data from Supabase. Requires running backend. |

Mock mode is the default for development. Switch to API mode when testing against real backend.

Mock services are in `src/services/mock/`. Each mock implements the same interface as the real service.

---

## Supabase Setup (Production)

1. Create a new Supabase project at https://supabase.com.
2. Copy the project URL and anon key to your `.env.local`.
3. Apply the schema:
   ```bash
   npx supabase link --project-ref your-project-ref
   npx supabase db push
   ```
4. Apply seed data (optional, for staging):
   ```bash
   psql $DATABASE_URL -f revelis-backend/supabase/seed.sql
   ```
5. Configure Auth:
   - Enable Phone auth provider.
   - Set OTP expiry to 300 seconds.
   - Configure SMS provider (Twilio recommended).
6. Configure Storage:
   - Create buckets: `avatars`, `event-images`, `gallery`, `stories`.
   - Set size limits: avatars (2MB), event-images (10MB), gallery (10MB), stories (50MB).
7. Configure Realtime:
   - Enable for: chat_messages, event_stories, sos_alerts.

---

## EAS Build

### Configure EAS

```bash
cd revelis-app
eas build:configure
```

### Build for iOS

```bash
eas build --platform ios --profile production
```

### Build for Android

```bash
eas build --platform android --profile production
```

### Build Profiles (eas.json)

```json
{
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal"
    },
    "preview": {
      "distribution": "internal",
      "ios": { "simulator": true }
    },
    "production": {
      "autoIncrement": true
    }
  }
}
```

---

## TestFlight / Play Store Internal Testing

### iOS (TestFlight)

```bash
eas submit --platform ios
```

Requires: Apple Developer account, App Store Connect app created, ASC API key configured in EAS.

### Android (Internal Testing)

```bash
eas submit --platform android
```

Requires: Google Play Console account, app created, service account JSON configured in EAS.

---

## Store Submission Checklist

### Both Platforms
- [ ] App icon (1024x1024 PNG, no transparency, no rounded corners)
- [ ] Screenshots for all required device sizes
- [ ] Privacy policy URL (hosted, publicly accessible)
- [ ] Terms of service URL
- [ ] Support URL and email
- [ ] App description (see docs/ASO.md)
- [ ] Age rating questionnaire completed
- [ ] In-app purchase configuration (if applicable)
- [ ] Content rights declaration

### iOS Specific
- [ ] App Review Information (demo account credentials)
- [ ] Export compliance (encryption: uses HTTPS = Yes, exempt = Yes for standard encryption)
- [ ] App Tracking Transparency: not required (no IDFA usage)
- [ ] Privacy Nutrition Labels filled (see docs/SECURITY_MODEL.md section 12)
- [ ] Xcode archive uploaded via EAS or Transporter
- [ ] TestFlight internal testing passed

### Android Specific
- [ ] Data Safety form completed (see docs/SECURITY_MODEL.md section 13)
- [ ] Target API level: 34+ (Android 14)
- [ ] AAB (Android App Bundle) format
- [ ] Internal testing track: minimum 20 testers for 14 days before production
- [ ] Content rating questionnaire (IARC)
- [ ] App signing: Google Play App Signing enabled

---

## Troubleshooting

### Common Issues

**Expo build fails with "SDK version mismatch"**
```bash
npx expo install --fix
```

**iOS simulator: "No bundle URL present"**
```bash
npx expo start --clear
```

**Android: "Unable to load script"**
```bash
npx expo start --clear
adb reverse tcp:8081 tcp:8081
```

**Supabase local: "Connection refused on port 54322"**
```bash
npx supabase stop
npx supabase start
```

**Mock data not loading**
Ensure `EXPO_PUBLIC_USE_MOCK=true` in `.env.local` and restart the dev server.

**TypeScript errors after pulling**
```bash
npm install
npx expo start --clear
```

---

## Security Checklist

- [ ] All API keys in environment variables, never committed
- [ ] .env.local in .gitignore
- [ ] Supabase service role key never in client code
- [ ] RLS enabled on all tables
- [ ] Certificate pinning configured for production
- [ ] Secure storage used for tokens (expo-secure-store)
- [ ] No console.log in production builds
- [ ] Sentry source maps uploaded but not included in bundle
- [ ] Payment data never touches our servers
- [ ] OTP rate limiting configured in Supabase Auth

---

## Accessibility Checklist

- [ ] All images have accessibilityLabel
- [ ] All buttons have accessibilityRole and accessibilityLabel
- [ ] Touch targets minimum 44x44 points
- [ ] Color contrast ratios meet WCAG AA (4.5:1 text, 3:1 large text)
- [ ] Screen reader navigation order is logical
- [ ] Dynamic Type supported (text scales with system settings)
- [ ] Reduced Motion respected (useReducedMotion hook)
- [ ] VoiceOver/TalkBack tested on all primary flows
- [ ] Error states announced to screen reader
- [ ] Focus management on modal/sheet open and close

---

## Production Checklist

- [ ] All environment variables set for production
- [ ] Sentry configured with correct DSN and environment
- [ ] Analytics endpoint configured (when switching from mock)
- [ ] Rate limiting verified on all endpoints
- [ ] Database indexes verified with EXPLAIN ANALYZE on critical queries
- [ ] Supabase connection pooling configured (transaction mode)
- [ ] Redis cache warming script ready for launch
- [ ] Cloudflare WAF rules active
- [ ] SSL certificate valid and auto-renewing
- [ ] Monitoring dashboards set up (Grafana)
- [ ] Alerting rules configured (PagerDuty/Slack)
- [ ] Backup verification: restore tested
- [ ] Load testing completed (target: 500K concurrent)
- [ ] Rollback procedure documented and tested
- [ ] On-call rotation established
