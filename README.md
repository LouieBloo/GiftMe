# GiftMe

Wishlist app (gimmie.gifts) as an npm-workspaces monorepo.

| Folder | What | Package |
|---|---|---|
| `app/` | Angular client | `@giftme/app` |
| `server/` | Express 5 + MongoDB API (TypeScript) | `@giftme/server` |
| `shared/` | Types and helpers used by both (API models, validation limits, icon list) | `@giftme/shared` |

`shared` ships as TypeScript source with no build step: the Angular build, Vitest, `tsx` and the server bundle (`tsup`) all compile it directly.
Import it as `import { WishList, limits, iconNames } from '@giftme/shared'`.

## Setup

Node 26.15 (`.nvmrc`; the Angular CLI needs it), then from the repo root:

```bash
npm install                       # one install for all three workspaces
cp server/.env.example server/.env   # set DATABASE_URL and JWT_SECRET at minimum
npm run dev:server                # API on :3000 (see server/README.md for a local MongoDB)
npm run dev:app                   # Angular on :4200, talks to http://localhost:3000/api
```

## Scripts (root)

| Command | |
|---|---|
| `npm test` | server (Vitest) + app (Angular/Vitest) tests |
| `npm run typecheck` | shared, server and app type checks |
| `npm run lint` | server ESLint |
| `npm run build` | production Angular build, then the server bundle |

## API prefix

The API lives under `/api` (e.g. `/api/users/login`) so the same origin can also serve the Angular app.

## Docker

```bash
docker build -t giftme .
docker run -p 3000:3000 -e DATABASE_URL=mongodb://... -e JWT_SECRET=... giftme
```

One image: the server serves the API at `/api` and the built Angular app (`STATIC_DIR`) everywhere else, with
`index.html` as the fallback for client-side routes. Set `TRUST_PROXY` to the number of proxies in front of it.

## Deploying to Railway

1. Create a free MongoDB Atlas M0 cluster, add a database user, and allow network access from `0.0.0.0/0`
   (Railway has no fixed outbound IPs). Copy the `mongodb+srv://...` connection string.
2. In Railway: **New Project → Deploy from GitHub repo**. `railway.json` makes it build the `Dockerfile` and
   health-check `/api/`.
3. Set these variables on the service:
   - `DATABASE_URL`: the Atlas connection string (include a database name, e.g. `/giftme`)
   - `JWT_SECRET`: a long random string (`openssl rand -hex 32`)
   - `CLIENT_URL`: the canonical public URL (e.g. `https://gimmie.gifts`) — used for canonical tags, Open Graph URLs, `sitemap.xml`, and `robots.txt`
4. **Settings → Networking → Generate Domain** for a free `*.up.railway.app` URL (custom domains work too).

Railway injects `PORT` itself; the default `TRUST_PROXY=1` is correct behind its proxy. Optionally set a usage limit
under the project's billing settings. Email (`SENDING_EMAILS`) and notifications (`SENDING_NOTIFICATIONS`) stay off
unless you configure SendGrid / Redis.
