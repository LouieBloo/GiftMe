# GiftMe API

Express 5 + MongoDB (Mongoose 9) backend for the GiftMe / gimmie.gifts wishlist app. TypeScript, ESM, Node 22+. Part of the monorepo (see the root README); all routes are under `/api`.

## Quick start

```bash
cp .env.example .env     # set DATABASE_URL and JWT_SECRET at minimum
npm install              # run from the repo root (workspaces)
npm run dev              # tsx watch;  production: npm run build && npm start
```

### Local MongoDB (Docker)

```bash
docker run -d --name giftme-mongo -p 27017:27017 -v giftme-mongo-data:/data/db mongo:8
```

This matches the default `DATABASE_URL=mongodb://127.0.0.1:27017/giftme`. Data persists in the `giftme-mongo-data` volume.
Later: `docker stop giftme-mongo` / `docker start giftme-mongo`; to wipe everything,
`docker rm -f giftme-mongo && docker volume rm giftme-mongo-data`.

`npm run dev` and `npm start` load `.env` automatically (`--env-file-if-exists`). The server refuses to start with a clear
message if `DATABASE_URL` / `JWT_SECRET` (or, when enabled, `SENDGRID_KEY` / `REDIS_HOST`) are missing.
All settings are documented in [`.env.example`](.env.example).

## Scripts

| Command | |
|---|---|
| `npm run dev` | run from source with restarts on change (tsx)
| `npm run build` / `npm start` | bundle to `dist/` / run the bundle
| `npm run typecheck` | tsc (tests are not type-checked) |
| `npm test` | run the Vitest suite (no database needed) |
| `npm run coverage` | tests with coverage |
| `npm run lint` | ESLint |

## Layout

```
app.ts            createApp(): middleware + routes, no side effects (tests import this)
bin/www.ts        entry point: validates config, connects Mongo, starts worker + HTTP server, graceful shutdown
config/           env-driven config (the icon whitelist lives in ../shared)
routes/           express routers; route-manager.ts turns { validation, handler } modules into middleware
src/<feature>/    one file per endpoint exporting { validation, handler }
src/models/       Mongoose schemas
src/lib/          passwords (scrypt), validators, ApiError
src/notifications + src/queue   change notifications: BullMQ (Redis) debounces edits, then one email per list
test/             Vitest + supertest; Mongoose statics are stubbed so no DB is required
```

## Behaviour worth knowing

- **Auth:** JWT (HS256) in `Authorization: Bearer`. Public list views use optional auth: a bad token is treated as anonymous.
- **Passwords:** scrypt. Accounts created before the upgrade have PBKDF2 hashes; they keep working and are re-hashed on next login.
- **Password reset:** the emailed token is stored only as a SHA-256 hash, is single use, and expires after 1 hour. The endpoint answers 200 for unknown emails.
- **List privacy:** lists are `private` by default and only their owner can open them. The owner can switch a list to link sharing, which gives it a random share link (`/l/<token>`) that anyone can view without an account. Gift claiming works for guests too (a token kept in the browser, sent as `X-Guest-Token`). The address is only shown to the owner and to people who have claimed a gift on the list. Turning sharing off, or creating a new link, stops old links working immediately.
- **CORS:** with `CORS_ORIGINS` unset, any origin is allowed in development and only same-origin in production.
- **Rate limiting:** the wishlist API is limited per IP (`RATE_LIMIT_API_MAX`, default 600 per 15 min). Login, register and password endpoints are limited per IP (`RATE_LIMIT_MAX` per 15 min). Set `TRUST_PROXY` to the number of proxies in front of the app, otherwise every client looks like the proxy.
- **Claims:** claiming is an atomic update, so concurrent claims of one item have exactly one winner.
- **Notifications / emails** are off until `SENDING_NOTIFICATIONS` / `SENDING_EMAILS` are `true`.
