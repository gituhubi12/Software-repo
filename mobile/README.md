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
4. Set the existing Supabase project URL and its public anon/publishable key in `.env`.
5. Start Expo: `npx expo start`
6. Scan the QR code with Expo Go on a compatible device.

Never put a Supabase `service_role` or secret key in this app. Only public client keys belong in `EXPO_PUBLIC_*` variables.

## Current first milestone
- Jays Biryani burgundy, gold and cream design system
- Live menu loaded from `get_customer_menu`
- Search and category filters
- Cart and quantity controls
- Guest checkout through `submit_customer_order`
- Displays order number and private tracking token after successful submission
- Dedicated order lookup using order number plus private UUID tracking token
- Order status, item summary, quantities, and total shown after a successful lookup
- Confirmation screen can open tracking with the new order details prefilled

The app uses the existing customer RPCs and does not create duplicate menu or order tables. Payments are not integrated; checkout submits an order request for restaurant confirmation.

## Next
- Test order tracking against a real test order using `get_customer_order_status`
- Add customer account features only after deciding the account and privacy model
- Test the full customer-to-admin order flow
- Configure EAS project linking and production app builds
