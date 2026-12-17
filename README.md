# RestaurantOS starter

A Vite-based frontend starter for a restaurant management workspace.

## Run locally
1. Install Node.js (LTS).
2. In this folder run `npm install`.
3. Run `npm run dev`.
4. Open the local URL printed by Vite.

## Deploy to Vercel
- Framework preset: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Root directory: repository root

## Supabase
Add your Supabase project URL and anon/public key to `src/config.js`.
Never put a `service_role` key in frontend code.

This is a UI starter, not a finished production POS. The module pages are placeholders.
Reconcile database schema and test authentication, permissions, and tenant isolation before real use.
