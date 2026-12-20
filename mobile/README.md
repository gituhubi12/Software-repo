# Jays Biryani mobile app

Expo / React Native app for Android and iOS. This app lives separately from the existing Vite admin dashboard and customer website.

## Requirements
- Node.js LTS (Expo SDK 58 requires a supported modern Node.js release)
- npm
- Expo Go for quick device previews, or an Expo development build for native testing

## Local setup
1. Open a terminal in this folder: `cd mobile`
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env`.
4. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env`.
5. Start Expo: `npx expo start`
6. Scan the QR code with Expo Go on a compatible device.

For cloud builds, set the same variables in the Expo project's Environment variables page for the relevant environment (Preview for the preview APK). The publishable key is intended for public clients; never use a Supabase service_role or secret key in this app.

## Authentication
- Phone number sign-in using SMS OTP (`signInWithOtp` and `verifyOtp`)
- Email/password sign-in and account registration
- Email password-reset request
- Persistent Supabase Auth sessions stored with AsyncStorage

Phone OTP requires Phone authentication to be enabled in Supabase and a supported SMS provider configured. SMS delivery may incur provider charges. Email signup may require the customer to confirm their email, depending on the Supabase Auth settings.

## Ordering
- Live menu loaded from `get_customer_menu`
- Search and category filters
- Cart and quantity controls
- Checkout through `submit_customer_order`
- Displays order number and private tracking token after successful submission
- Dedicated order lookup using order number plus private UUID tracking token
- Order status, item summary, quantities, and total shown after a successful lookup

The app uses the existing customer RPCs and does not create duplicate menu or order tables. Payments are not integrated; checkout submits an order request for restaurant confirmation.

## Build
- Preview APK: `npx eas-cli@latest build --platform android --profile preview`
- iOS preview: `npx eas-cli@latest build --platform ios --profile preview`

Before testing a new build, verify that the Preview environment has both Supabase variables configured.
