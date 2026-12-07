# RapidRescue — Vercel frontend deployment (first stage)

Source inspected: `Rapid-Rescue-main(1).zip`, frontend React + Vite in `client/`, npm workspaces in the repository root.

## Add this file
Copy `client/vercel.json` into the existing `client/` directory; commit and push. It enables direct navigation to React Router routes (`/login`, `/reporter`, `/driver`, `/provider`, `/admin`).

## Import on Vercel
1. Vercel → Add New → Project → Import `fardin0045/Rapid-Rescue`.
2. Set **Root Directory**: `client`.
3. **Framework**: Vite.
4. **Build Command**: `npm run build`.
5. **Output Directory**: `dist`.
6. **Install Command**: default (npm workspace support).
7. Deploy as a preview/test frontend.

## Important limitations
The current frontend uses relative `/api` requests and Socket.IO (`client/src/services/api.js` and `realtime.js`). Vite proxies those **only in local development** (`client/vite.config.js`). Production Vercel URLs will *not* have a working backend until a public API is deployed and API routing/authentication are configured. Do not interpret an API 404 or login failure as a frontend build failure.

The backend (`server/src/server.js`) creates a long-running HTTP/Socket.IO server and runs a dispatch worker plus scheduled payment maintenance. It needs a compatible persistent backend or a purposeful serverless rewrite. Vercel's support for Socket.IO does not automatically migrate continuous dispatch timers.

After backend deployment, add Vercel external rewrites for `/api` (and choose a tested Socket.IO solution) and configure Express `CLIENT_ORIGIN`, secure cookies, and SSLCommerz callback URL. Never put `MONGODB_URI` or payment secrets in `VITE_` variables.

Refs:
- https://vercel.com/docs/frameworks/frontend/vite
- https://vercel.com/docs/monorepos
- https://vercel.com/docs/routing/rewrites
