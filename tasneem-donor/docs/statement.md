# Individual contribution statement (Tasneem, Donor and Eligibility)

Shared evidence placeholders used below:

* `[REPO_URL]` — **https://github.com/TasneemHazem10/blood_donation-cloud-.git** (`main`, the three feature branches, `v1.0` and the source ZIP are pushed/created; PRs and real per-student commits still pending).
* `[PR_LINK_*]`, `[COMMIT_HASH_*]` — real PR/commit links per contribution.
* `[EVIDENCE: ...]` — screenshot, copied request/response, SQL row image or log excerpt.
* `[DEPLOYED_URL]` — **https://bdo-organizer.bdo-organizer.workers.dev** (public Cloudflare URL, not localhost).

## 1. Owned component and functions implemented

Owned component: **Donor and Eligibility service** (`tasneem-donor/service/`), including authentication and the donor-facing profile screens.

| Function | Source | What it does |
| --- | --- | --- |
| `register(ctx)` / `login(ctx)` / `me(ctx)` | `tasneem-donor/service/controllers/auth.js` | Password hashing, JWT issue, account lookup, organizer invite gate, Turnstile check |
| `getProfile(ctx)` / `updateProfile(ctx)` / `getEligibility(ctx)` / `getDonations(ctx)` / `deleteAccount(ctx)` | `tasneem-donor/service/controllers/donors.js` | Profile + eligibility + donation history, partial updates, guarded deletion |
| `eligibility(ctx)` / `recordDonation(ctx)` / `getDonor(ctx)` | `tasneem-donor/service/controllers/internal.js` | Internal queries for Booking; idempotent donation recording |
| `evaluate(donor,date)` / `validateProfile(body,partial)` | `tasneem-donor/service/services/eligibility.js` | 18–65 age, ≥50 kg, 56-day interval, deferral, next eligible date; profile validation |
| `hashPassword` / `verifyPassword` / `createToken` / `verifyToken` | `common/shared/crypto.js` | PBKDF2-SHA256 (60,000 iterations) and HS256 JWT using WebCrypto |
| `verifyTurnstile` / `check` | `tasneem-donor/service/external/turnstile.js`, `tasneem-donor/service/services/authRateLimit.js` | Bot verification and 8-per-10-minute attempt limit |

Function list is present in source and exercised by `npm test` / Floci smoke. Git evidence placeholder: `[EVIDENCE: function list linked to [PR_LINK_DONOR_AUTH], [COMMIT_HASH_DONOR_ELIGIBILITY]]`.

## 2. Frontend work

* `tasneem-donor/frontend/auth.js`: login form, registration form with role switch, donor fields (blood type, weight, birth year, optional phone), hidden organizer invite field, Turnstile widget loader and token collection, session storage through `api.js`.
* `tasneem-donor/frontend/profile.js`: profile screen with eligibility banner, editable donor details, donation timeline, delete-account button with confirmation.

Evidence placeholder: `[EVIDENCE: screenshots of #/register, #/profile eligible and ineligible banners, #/bookings]`.

## 3. Backend/API work

Routes in `tasneem-donor/service/routes.js` (12 total):

| Public | Auth / internal |
| --- | --- |
| `GET /api/health/donor`, `POST /api/auth/register`, `POST /api/auth/login` | `GET /api/auth/me`, `GET/PUT /api/donors/me`, `GET /api/donors/me/eligibility`, `GET /api/donors/me/donations`, `DELETE /api/donors/me`, `GET /internal/donors/:id/eligibility`, `POST /internal/donations`, `GET /internal/donors/:id` |

Runtime files mirror Habiba's service: `server.js` (:3002), `lambda.js`, `worker.js`.

Donor routes are verified by `npm test` / Floci smoke; capture placeholder: `[EVIDENCE: one request/response per donor endpoint; decoded JWT payload with passwordHash absent]`.

## 4. Data operations

| Table | Create | Read | Update | Delete | Search |
| --- | --- | --- | --- | --- | --- |
| `bdo_users` | `insert` in `register` (id = lower-cased email) | `get` in login/`me` | — | `remove` in `deleteAccount` | duplicate check by `get(email)` |
| `bdo_donors` | `put` alongside user | `get`, internal `get` | `update` profile and `lastDonationDate` | `remove` in `deleteAccount` | — |
| `bdo_donations` | `insert` in `recordDonation` (id = booking id on check-in) | `get` for idempotency | — | `remove` in `deleteAccount` | `search('bdo_donations','donorId')` sorted by date |

Evidence placeholder: `[EVIDENCE: SQL/DynamoDB rows after register, profile update, donation record and account deletion]`.

## 5. Input validation and error handling

* `emailField` lower-cases and validates format; `stringField` enforces name 2–80, password 8–128 for register (1–128 for login).
* `validateProfile`: blood type one of eight values, weight 30–300 kg, birth year 1900–current, phone ≤ 30 characters; partial mode for `PUT`.
* `evaluate` validates the date and returns a structured `eligible/reason/nextEligibleDate` result; missing profile is a valid `eligible:false` response.
* Turnstile: missing token → `401`, upstream unavailable → `502`; without a secret the code explicitly uses development mode.
* `authRateLimit.check` → `429 RATE_LIMIT`; duplicate email/bad invite → `409`; wrong password/no token → `401`; donor-only routes → `403`.

Verified by local + Floci smoke for 400/401/403/409 cases; the 429 branch is captured in `evidence/DON-14-rate-limit.txt` (attempts 1–8 = 401, attempt 9 = 429).

## 6. Tests

Automated cases DON-01–DON-16 are in `common/docs/testing.md`: valid registration/login, both roles, `me`, eligibility states, profile update, history, duplicate email, wrong password, missing token, role misuse, invalid profile, rate limit, deletion blocked by booking, Turnstile without token. Most are covered by `tasneem-donor/tests/donor-api.test.js`, `tasneem-donor/tests/donor-rules.test.js` and `common/tests/integration.test.js`; DON-14 and the missing-token branch of DON-16 are now covered by `tasneem-donor/tests/auth-protection.test.js` and captured in `evidence/DON-14-rate-limit.txt` and `evidence/DON-16-turnstile-missing-token.txt`. The live widget-token branch was then exercised from a real browser on the public site: a fresh donor registered (HTTP 201), logged out, and logged in again (HTTP 200), with the Donor Worker accepting the browser-generated token through Cloudflare `siteverify` both times. Evidence: `evidence/TURNSTILE-LIVE-VALIDATION.txt` and `evidence/TURNSTILE-LIVE-*.png`.

Verified by `npm test` (60/60 overall), local + Floci smoke (22/22 each) and the public Workers + Neon run in `evidence/PUBLIC-SMOKE.txt` (register, login, eligibility, 401/409 cases); keep captured output for report evidence.

## 7. Integration work

* Called by Booking: `GET /internal/donors/:id/eligibility?date=<drive date>` before a seat is held, and `POST /internal/donations` on `attended` check-in.
* Calls Booking `GET /internal/donors/:id/active-bookings` before allowing account deletion, and `POST /internal/donors/:id/anonymize` afterwards so booking history keeps no name or email.
* JWT produced here is accepted by the other two services through the shared `verifyToken()` and `JWT_SECRET`; the router performs role checks.
* Turnstile is verified server-side on register/login while the public site key is injected into the client config. The widget now re-renders on every auth screen, including after in-app navigation from logout to login; the live round trip is in `evidence/TURNSTILE-LIVE-VALIDATION.txt`.

Verified by local + Floci smoke: check-in `attended` records the donation; capture placeholder remains `[EVIDENCE: Booking request/response to donor service + donation row created after check-in]`.

## 8. Important technical decisions

1. **WebCrypto (PBKDF2 + HMAC)** instead of a Node-only crypto library so identical code works in Node.js 24 and Workers.
2. **Email as primary key** for users and donors, so JWT `id`, internal lookups and booking composite ids stay consistent.
3. **Default 56-day interval** via `DONATION_INTERVAL_DAYS`, with `nextEligibleDate` computed from `lastDonationDate` or `deferredUntil`.
4. **In-memory rate limiter** as a local stop-gap, with Cloudflare WAF rate limiting recommended for production.
5. **Turnstile development bypass** when no secret is configured, so the three-person team can test locally without paid keys.

Evidence placeholder: `[EVIDENCE: code links [COMMIT_HASH_DONOR_CRYPTO], [COMMIT_HASH_DONOR_RATE_LIMIT]]`.

## 9. Significant difficulties and fixes

1. **Worker CPU budget vs password hashing.** 60,000 PBKDF2 iterations are acceptable locally; register/login succeeded repeatedly on the deployed Worker during `evidence/PUBLIC-SMOKE.txt`, so no timeout was observed. Further load testing would still be needed before production (`common/docs/notes.md`).
2. **Turnstile keys without payment.** Locally the code returns `{mode:'development'}` when `TURNSTILE_SECRET` is unset, so the team can work without keys. For live evidence, Cloudflare's published free dummy PASS keys were used: the secret was set only as a Worker secret and the public site key was injected into the deployed frontend config. The full browser round trip is in `evidence/TURNSTILE-LIVE-VALIDATION.txt`; tokens and secrets were redacted from all tracked evidence.
3. **Eligibility edge cases (deferral vs interval vs age).** Solved by evaluating rules in a fixed order in `evaluate()` and returning a machine-readable `nextEligibleDate`, including `null` when age makes donation permanently ineligible.
4. **Deleting a donor with upcoming bookings would orphan booking rows.** Solved by calling Booking's active-bookings endpoint and returning `409` until the donor cancels.

Evidence placeholder: `[EVIDENCE: before/after eligibility JSON; 409 deletion response]`.
