# Security Vulnerability Audit

**Date:** 2026-12-09
**Scope:** Full repository (`server/`, `app/`, `shared/`, `Dockerfile`, and npm dependencies)

## Executive Summary

Overall, the application has a strong security baseline—including `scrypt` password hashing with timing-safe comparisons, HS256-pinned JWT verification, `express-validator` + `matchedData` input filtering, Helmet headers, and brute-force rate limiting on auth endpoints.

| Focus Area | Status | Summary |
| :--- | :--- | :--- |
| **Package Vulnerabilities** | **1 Low** | `esbuild` (`GHSA-g7r4-m6w7-qqqr`, dev-only via `tsup`, Windows dev server only). Zero Critical/High/Moderate issues. |
| **Remote Code Execution (RCE)** | **None Found** | No `child_process`, `eval`, `new Function`, `vm`, unsafe deserialization, or dynamic path/import sinks. |
| **SQL / NoSQL Injection** | **None Found** | Uses MongoDB/Mongoose (no SQL). All route inputs are type-checked (`isString`, `isMongoId`, `isInt`) and isolated via `matchedData(req)` before hitting queries. |
| **Other Security Findings** | **3 Medium, 4 Low** | See checklist below. |

---

## Findings & Remediation Checklist

### Package Vulnerabilities

- [ ] **[Low] `esbuild` 0.27.3–0.28.0 (`GHSA-g7r4-m6w7-qqqr`)**
  - **Location:** `node_modules/tsup/node_modules/esbuild` (pulled in by devDependency `tsup` in `server/package.json`)
  - **Details:** Arbitrary file read when running esbuild's development server on Windows. Not exposed in production (omitted by `npm ci --omit=dev` in `Dockerfile`).
  - **Fix:** Run `npm audit fix`.

---

### Medium Severity

- [ ] **[Medium] Cross-User / Unauthenticated Exposure of Wishlist Fields (Address, Subscribers, Internal IDs)**
  - **Location:** `server/routes/wishlist.ts` (lines 39–40), `server/src/wish-list/list/get.ts` (lines 16–42)
  - **Details:** `GET /api/wishlist/:id` (unauthenticated via `optionalAuth`) and `POST /api/wishlist/query` (any authenticated user can query `{ owner: "<otherUserId>" }`) return the full wishlist document, including:
    - `address` (the list owner's physical shipping address)
    - `subscribers` (array of subscriber `userId`s and timestamps)
    - `pendingNotificationJobId` (internal BullMQ job ID)
  - **Fix:**
    - Exclude `pendingNotificationJobId` and raw `subscribers` from public/non-owner responses (return a boolean `isSubscribed` for the caller instead).
    - Decide whether `address` should require authentication or explicit opt-in before being returned on public list links.
    - Restrict `POST /api/wishlist/query` so `owner` filters only allow `req.credentials._id` unless cross-user list enumeration is intentional.

- [ ] **[Medium] Permissive Default CORS (`*`) When `CORS_ORIGINS` Is Unset**
  - **Location:** `server/app.ts` (line 17), `server/config/main-app-config.ts` (lines 35–36)
  - **Details:** When `CORS_ORIGINS` is empty, `cors()` allows any origin (`*`), permitting any third-party site to read responses from public endpoints (such as `GET /api/wishlist/:id`).
  - **Fix:** Default to `origin: false` (same-origin only) in production when `CORS_ORIGINS` is unset, since the Express server already serves the built Angular app in production.

- [ ] **[Medium] Disabled Content Security Policy (CSP) + `localStorage` JWTs**
  - **Location:** `server/app.ts` (line 28), `app/src/app/services/auth-service/auth.service.ts` (lines 54–60)
  - **Details:** Helmet's CSP is completely disabled (`contentSecurityPolicy: false`) for the served Angular app, and 7-day JWTs are stored in `localStorage`. While Angular's template sanitization currently prevents XSS (no `innerHTML` or `bypassSecurityTrust*` usage found), any future XSS or compromised dependency could steal long-lived tokens.
  - **Fix:** Configure an explicit CSP compatible with Angular (`script-src 'self'`, `object-src 'none'`, `base-uri 'self'`, plus Google Fonts in `style-src`/`font-src`), and/or consider moving session tokens to `HttpOnly; Secure; SameSite=Lax` cookies.

---

### Low Severity & Hardening

- [ ] **[Low] No Rate Limiting on Non-Auth API Endpoints**
  - **Location:** `server/routes/users.ts` (lines 15–27), `server/routes/wishlist.ts`
  - **Details:** Auth endpoints have `authLimiter` (30 req / 15 min), but wishlist, item, and user lookup endpoints (`GET /api/wishlist/:id`, `GET /api/wishlist/:id/exists`, `GET /api/users/:id`, `POST /api/wishlist/item`) have no rate limiting, allowing automated scraping or resource spam.
  - **Fix:** Add a general rate limiter (e.g., 100–300 req / 15 min per IP) across `/api`.

- [ ] **[Low] Password Reset Does Not Invalidate Existing JWTs**
  - **Location:** `server/src/user/change-password.ts` (lines 22–24), `server/src/authentication/tokens.ts` (lines 8–18)
  - **Details:** Stateless 7-day JWTs remain valid even after a user resets their password.
  - **Fix:** Add a `tokenVersion` or `passwordChangedAt` field on the user model, include it in the JWT payload, and validate it on authenticated requests (or shorten JWT expiry and add refresh tokens).

- [ ] **[Low] Loose URL Protocol Validation on Item Links**
  - **Location:** `server/src/wish-list/list/item/add.ts` (line 12), `server/src/wish-list/list/item/update.ts` (line 11)
  - **Details:** `.isURL()` with default options accepts `ftp://` and protocol-less strings (e.g., `example.com`), which resolve as relative paths in `<a [href]="item.link">` (`app/src/app/components/lists/list-items/list-item-single/list-item-single.component.html:37`). Angular's sanitizer blocks `javascript:` URLs, so this is not XSS.
  - **Fix:** Change to `.isURL({ protocols: ['http', 'https'], require_protocol: true })`.

- [ ] **[Info] Minor Information Leaks & Legacy Crypto**
  - **Registration email enumeration:** `server/src/user/registration.ts` (lines 13–20) returns `403 Email Exists` for registered emails (unlike `/login` and `/reset-password`).
  - **Claim metadata visible to list owner:** `server/src/wish-list/list/get.ts` (lines 76–77) strips `item.claimedUser` for the list owner, but leaves `item.dateClaimed` and `item.purchased` in the response.
  - **Legacy PBKDF2-1000 fallback:** `server/src/lib/passwords.ts` (lines 29–31) still accepts legacy 1,000-iteration PBKDF2 hashes until upgraded on login. Plan a cutoff date to retire legacy hashes.
