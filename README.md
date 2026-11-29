# CHRIST Academic Intelligence

React and TypeScript staff portal for CHRIST Academic Intelligence. The public entry page explains the work available to each role. Clerk handles sign-in. The [Flask service](https://github.com/samarthghag/CHRIST-Academic-Intelligence-Backend) authorizes academic requests.

## Run locally

From this repository root, run `npm ci`, copy `.env.example` to `.env.local`, then run `npm run dev`. Set `VITE_CLERK_PUBLISHABLE_KEY` to the development application’s public key and `VITE_API_BASE_URL` to the Flask origin, without an `/api` suffix. The local defaults use http://localhost:5173 and http://127.0.0.1:5000.

## Deploy

Import this repository into Vercel with the repository root as the project directory. Use `npm run build` and output directory `dist`. Set both public variables before building. In the backend, add the exact frontend origin to `CORS_ORIGINS` and `CLERK_AUTHORIZED_PARTIES`. Configure Clerk for the deployed frontend domain. Database, Storage and Clerk backend credentials belong in the Flask service environment.

Run `npm run build` for a production check. The optional desktop and mobile smoke check in `tests/browser-smoke.cjs` uses Playwright Core and a local Chromium browser against Vite with an empty Clerk publishable key.
