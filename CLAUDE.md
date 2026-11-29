# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

ChatLingua is a real-time chat app for language-exchange practice: two users with different native/learning languages chat, and messages can be machine-translated on demand (via Gemini). Monorepo with an Express/PostgreSQL backend and a Vite/React frontend, deployed together (Express serves the built frontend in production).

## Commands

Run from the repo root unless noted.

```bash
# Install (root postinstall also installs backend + builds frontend)
npm install

# Dev (two processes)
npm run dev:backend     # nodemon backend/index.js on PORT (default 5000)
npm run dev:frontend    # vite dev server on :3000, proxies /api and /socket.io to :5000 (override with DEV_PROXY_TARGET)

# Build frontend for production (output: frontend/dist, served by Express)
npm run build

# Start production server (serves API + built frontend)
npm start

# Backend tests (Jest + Supertest, run from backend/ or via root `npm test`)
npm run test --prefix backend
# equivalent to: cross-env NODE_ENV=test node src/database/migration/create-database.js && cross-env NODE_ENV=test jest --runInBand
# Run a single test file:
cd backend && cross-env NODE_ENV=test node src/database/migration/create-database.js && cross-env NODE_ENV=test npx jest src/test/user.test.js --runInBand

# Database (run inside backend/)
npm run db:build --prefix backend      # drops & recreates schema from src/database/build.sql (NODE_ENV=dev)
npm run db:seed --prefix backend       # seeds from src/database/seed-data.sql
npm run db:cleanup:self-chats --prefix backend

# Generate a JWT secret for .env
npm run secret --prefix backend
```

Tests always run `--runInBand` against a real Postgres database (no mocking) — `create-database.js` drops and rebuilds the schema before each run, so `TEST_DATABASE_URL`/`TEST_DB_URL` must point at a disposable database, never dev/prod.

No lint command is configured in either package.json.

## Environment

Backend `.env` (see `backend/.env.example`): `PORT`, `DEV_DATABASE_URL`/`DB_URL`, `PROD_DATABASE_URL`/`DATABASE_URL`, `TEST_DATABASE_URL`/`TEST_DB_URL`, `JWT_SECRET`, `SALT_ROUNDS`, `CLIENT_URL` (comma-separated allowed origins for Socket.IO CORS), `G_API_KEY` (Gemini API key for translation). With `NODE_ENV=production` the server refuses to start without a real `JWT_SECRET` (missing, blank, or the public development fallback all fail) and without `PROD_DATABASE_URL`/`DATABASE_URL`; never hardcode these values in `backend/config`.

Frontend `.env` (see `frontend/.env.example`): `VITE_API_URL`, `VITE_SOCKET_URL` — leave blank for local dev (Vite proxy) and same-origin production; set only when frontend and backend are hosted on different origins. `frontend/src/lib/urls.js` actively ignores a loopback URL baked into a production build and falls back to the current origin, so a stale `localhost` value in a prod `.env` is silently overridden rather than breaking the deploy.

## Architecture

### Backend (`backend/`) — layered Express app

`index.js` creates the HTTP server, attaches Socket.IO, and owns all realtime event handlers. `app.js` builds the Express app (middleware, routes, static frontend serving, error handler) and is required by `index.js` and by tests (via Supertest) — keep request-handling logic out of `index.js` and socket logic out of `app.js`.

Request flow: `src/routes` → `middleware/auth.js` (JWT from the `token` cookie, not a header) → `src/controllers/*` → `src/models/query/*` (raw `pg` SQL, no ORM) → `src/database/connection.js` (a single shared `pg.Pool`). Controllers validate input with Joi (`common/validations/*`), call query functions, and shape the JSON response as `{ message, status, data, count }`-style objects; errors are thrown as `CustomError(message, status)` (`src/middleware/error.js`) and forwarded via `next(err)` to the single `errorHandler`.

All routes are registered once, under `/api/*`, in `src/routes/user.js`; this is the contract used by the Vite frontend and the Jest suite. The old unprefixed legacy routes have been removed, so don't add unprefixed endpoints, and keep tests on `/api` paths.

Socket.IO auth reads the same JWT cookie during the handshake (`index.js`), then re-derives `profileId` from `profiles` by `user_id` and stores it on `socket.data`. All realtime events (`UserJoin`, `sendMessage`, `typing`) re-check chat membership against `chat_profiles` server-side before joining rooms or broadcasting — never trust `chatId`/`messageId` from the client without this check. Rooms are keyed by `String(chatId)`.

Translation (`src/controllers/Translate.js` + `common/helper.js`) calls the Gemini `generateContent` API directly over `fetch`, trying a list of model name candidates in order and falling back on failure/503/unchanged-text. Translation direction is derived server-side from the sender/receiver profiles' language settings, not from client input.

Database schema lives in `src/database/build.sql` (single source of truth, dropped/recreated by `db:build`/tests — there is no incremental migration system). Core tables: `users` → `profiles` (1:1, holds `native_language_id`/`learning_language_id` into `languages`) → `chats`/`chat_profiles` (join table, supports per-profile soft-delete via `deleted_by`/`deleted_at`) → `messages` (supports per-recipient soft-delete via the `deleted_for` integer array).

### Frontend (`frontend/`) — React + Vite, no router library in use despite `react-router-dom` being installed

Top-level navigation in `App.jsx` is manual `useState` page-switching, not `react-router-dom` routes. `AuthContext` (`src/context/AuthContext.jsx`) holds the session; `checkAuth()` calls `GET /profile` with a 4s race-timeout guard so a sleeping/cold backend never blocks the initial render. A logged-in user without `native_id`/`learn_id` is routed to `ProfilePage` to complete onboarding before `HomePage`.

All HTTP calls go through `src/lib/api.js`'s `request()` wrapper (always `credentials: 'include'` for the cookie-based JWT; normalizes backend error shapes `{message|error|errors[]|detail}` into a single thrown `Error`). Base URLs are resolved once in `src/lib/urls.js`: `API_BASE_URL` defaults to `/api` (relative, works with the Vite proxy and same-origin prod), `SOCKET_URL` defaults to `window.location.origin`; both are overridable via `VITE_API_URL`/`VITE_SOCKET_URL` but guard against a stale loopback value surviving into a non-local production build.

Realtime is split between `useSocket` (connection lifecycle, generic `emit`/`on`/`off`) and `useChat` (message state, `loadMessages`/`sendMessage`/`addMessage`, typing-indicator timeout) — `useChat` takes the `useSocket` ref so a `sendMessage` POST and its `sendMessage` socket emit stay in sync. Styling is Tailwind with a custom design-token palette (`frontend/tailwind.config.js`) — look there before inventing new color/spacing values.

In dev, Vite proxies `/api` and `/socket.io` to `http://localhost:5000` (`vite.config.js`). To develop against a remote backend, set `DEV_PROXY_TARGET` (shell or `frontend/.env`) instead of editing the config — never hardcode a production URL there; it has no `VITE_` prefix so it stays out of the client bundle. In production the Express server serves `frontend/dist` directly and both frontend/backend share an origin, so `/api` works unmodified.
