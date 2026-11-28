# Individual contribution statement (Hala, Booking and Reminder)

Shared evidence placeholders used below:

* `[REPO_URL]` — **https://github.com/TasneemHazem10/blood_donation-cloud-.git** (`main`, the three feature branches, `v1.0` and the source ZIP are pushed/created; PRs and real per-student commits still pending).
* `[PR_LINK_*]`, `[COMMIT_HASH_*]` — real PR/commit links per contribution.
* `[EVIDENCE: ...]` — screenshot, copied request/response, SQL row image or log excerpt.
* `[DEPLOYED_URL]` — **https://bdo-organizer.bdo-organizer.workers.dev** (public Cloudflare URL, not localhost).

## 1. Owned component and functions implemented

Owned component: **Booking and Reminder service** (`hala-booking/service/`).

| Function | Source | What it does |
| --- | --- | --- |
| `createBooking(ctx)` | `hala-booking/service/controllers/bookings.js` | Checks Drive + Donor, reserves seat, inserts booking, records confirmation |
| `myBookings(ctx)` / `driveBookings(ctx)` | same | Donor list and owner-filtered organizer list |
| `cancelBooking(ctx)` / `checkIn(ctx)` | same | CAS status transitions, seat release, donation recording, emails |
| `sendForDate(date,organizerId)` / `sendReminders(ctx)` / `listReminders(ctx)` | `hala-booking/service/controllers/reminders.js` | Idempotent reminder run and organizer email log |
| `stats` / `cancelDriveBookings` / `activeBookings` / `dailyReminders` | `hala-booking/service/controllers/internal.js` | Internal endpoints for Drive/Donor and the scheduler |
| `assertBookable` / `assertCanCancel` / `assertCanCheckIn` / `countStats` / `bookingKey` | `hala-booking/service/services/bookingRules.js` | Core booking state machine and statistics |
| `notify(booking,template,type)` / `templates.js` | `hala-booking/service/services/` | Persist every email attempt and render confirmation/reminder/cancellation HTML |

Function list is present in source and exercised by `npm test` / Floci smoke. Git evidence placeholder: `[EVIDENCE: function list linked to [PR_LINK_BOOKING_FLOW], [COMMIT_HASH_BOOKING_REMINDERS]]`.

## 2. Frontend work

* `hala-booking/frontend/drive-booking.js`: drive detail page with the slot table with live availability and donor "Book seat" action with confirmation dialog and error toast.
* `hala-booking/frontend/my-bookings.js`: "My bookings" page with cancel button and status badges, refreshing seat availability after cancellation.
* `hala-booking/frontend/organizer-tabs.js`: organizer Bookings tab (per-drive list, Attended/No-show buttons) and Emails tab (date picker, send button, reminder log table).

Evidence placeholder: `[EVIDENCE: screenshots of booking confirmation toast, My bookings page, organizer Bookings and Emails tabs]`.

## 3. Backend/API work

Routes in `hala-booking/service/routes.js` (13 total):

| Public | Auth / internal |
| --- | --- |
| `GET /api/health/booking` | `POST /api/bookings`, `GET /api/bookings/mine`, `GET /api/bookings`, `POST /api/bookings/:id/cancel`, `PATCH /api/bookings/:id/check-in`, `POST /api/reminders/send`, `GET /api/reminders`, `GET /internal/drives/:id/stats`, `POST /internal/drives/:id/cancellations`, `GET /internal/donors/:id/active-bookings`, `POST /internal/donors/:id/anonymize`, `POST /internal/reminders/daily` |

Runtime files: `server.js` (:3003), `lambda.js`, `worker.js`.

Booking routes are verified by `npm test` / Floci smoke; capture placeholder: `[EVIDENCE: one request/response per booking endpoint in common/docs/api.md section 4]`.

## 4. Data operations

| Table | Create | Read | Update | Delete | Search |
| --- | --- | --- | --- | --- | --- |
| `bdo_bookings` | `insert` with id `driveId__donorId` | `get`, `all` | `cas` to `cancelled/attended/no_show`, restore `confirmed` on retry path | none (status-based cancel) | `search('bdo_bookings','donorId')`, `search(...,'driveId')` |
| `bdo_reminders` | `put` for confirmation/cancellation/daily reminder | `get` for idempotency, `all` for organizer log | `update` status to `dev-log`/`sent`/`failed` with provider/message id | none (audit log retained) | in-memory filter by `organizerId` |

Statistics are computed in memory with `countStats()` from all booking rows for a drive.

Verified by local + Floci smoke: booking `201`, duplicate `409`, cancel/check-in, and reminder rows with 1 sent + 1 skipped; Floci report `storage:"s3"`.

## 5. Input validation and error handling

* `driveId`/`slotId` pattern check; `idParam` on path/query ids; `outcome` restricted to `attended`/`no_show`; reminder `date` must be `YYYY-MM-DD`.
* Business rules: drive must be `scheduled` and in the future, donor must be eligible for that date, slot must exist and have room, one booking per donor per drive.
* `409` for ineligible/full/duplicate/illegal state, `403` for non-owner check-in or cross-organizer listing/cancel, `400` for malformed ids/outcomes/dates, `502` when Drive/Donor/email upstream fails, `401` for missing internal key.
* Email errors are caught per message and stored as `status:'failed'` so a provider outage never fails the booking response.

Verified by local + Floci smoke for 400/401/403/409 cases; capture placeholder remains for `502` and response screenshots.

## 6. Tests

Automated cases BOK-01–BOK-20 are in `common/docs/testing.md`: normal booking/cancel/check-in, reminder idempotency, ineligible donor, full slot, double booking, unknown id, donor calling check-in, wrong outcome, wrong organizer, missing internal key, daily internal route, live email to the Resend account owner and to another donor. They are implemented in `hala-booking/tests/booking-api.test.js`, `hala-booking/tests/booking-rules.test.js` and `common/tests/integration.test.js`; the full suite is 60/60 PASS and both smoke runs are 22/22 PASS.

Verified by `npm test` (60/60), local + Floci smoke (22/22 each, report `storage:"s3"` on Floci) and the public Workers + Neon run in `evidence/PUBLIC-SMOKE.txt` (booking 201/409, reminders 1 sent + 1 skipped, check-in `attended`, donation recorded); keep captured output for report evidence.

## 7. Integration work

* Calls Drive internal GET / reserve / release for every booking and cancellation.
* Calls Donor internal eligibility before booking and donation recording on `attended` check-in.
* Is called by Drive for report stats and drive cancellation, and by Donor for active-bookings before account deletion.
* Sends email through `hala-booking/service/external/email.js` (Resend in live mode, Brevo fallback, `EMAIL_MODE=log` locally) and exposes the same reminder logic to the organizer button, the internal route and both cloud schedulers.

Verified by local + Floci smoke for booking, check-in, donation recording and report stats; capture placeholder remains `[EVIDENCE: cross-service call log lines with request and response for one booking and one check-in]`.

## 8. Important technical decisions

1. **Deterministic booking id `driveId__donorId`** to make one-booking-per-donor-per-drive a storage property.
2. **Reserve-then-insert with compensating release** so two concurrent donors cannot take the last seat; the seat counter itself is an atomic conditional database update.
3. **CAS for status changes** (`expected:{status:'confirmed'}`) so cancel and check-in cannot overwrite each other.
4. **Idempotency key for reminders** (`bookingId#reminder#date`) so repeated cron/button runs do not resend.
5. **Every email attempt is a database row**, giving the report and the UI an auditable log even when no Resend key exists.

Evidence placeholder: `[EVIDENCE: code links [COMMIT_HASH_HALA_RESEAT], [COMMIT_HASH_HALA_REMINDERS]]`.

## 9. Significant difficulties and fixes

1. **Concurrent booking / overbooking risk.** Solved with guarded `reserveSeat()` writes (SQLite/Neon conditional update; DynamoDB read-compare-update with retry) and compensation if the booking insert throws. Residual crash-window documented in `common/docs/limitations.md`.
2. **Duplicate reminder emails.** Solved with the deterministic reminder id and a `get()` check before sending; the second run reports `skipped`.
3. **Scheduling on two clouds.** Floci's EventBridge event shape was solved with a `source === 'aws.events'` branch in `lambda.js`; Cloudflare declares a Cron Trigger `0 6 * * *` and exports `scheduled()` in `worker.js`. Both call `sendForDate()`; the organizer Emails button remains a manual fallback. On the public deployment the organizer button and `POST /internal/reminders/daily` were verified (`evidence/PUBLIC-SMOKE.txt`); a scheduled Cron Trigger run was not separately captured.
4. **Free-tier email limits.** `EMAIL_MODE=log` locally avoids real sends; one controlled reminder run was performed with a git-ignored Resend key on the public Worker (`evidence/RESEND-LIVE-EMAIL.txt`). Resend testing mode delivers only to the account owner's address.
5. **Booking id separator.** `bookingKey()` uses `driveId__donorId`; `idParam()` accepts the `__` separator, and local + Floci smoke verify cancel/check-in with real ids.
6. **Donors never received emails from the public site.** Resend's shared sender `onboarding@resend.dev` only delivers to the Resend account owner; every other donor got `403`, stored as `failed`. Brevo was tried as a replacement but its sign-up phone verification failed, so Resend stayed (now tried first, with Brevo as an optional fallback in `hala-booking/service/external/email.js`). The Booking Worker and the Floci Lambda use a team Resend key; a booking by the account owner was delivered (`evidence/RESEND-LIVE-EMAIL.txt`). Reaching every donor needs a verified domain.

Verified by local, Floci and public smoke: 1 reminder sent + 1 skipped on the second run in each; the public manual reminder route and organizer button are evidenced in `evidence/PUBLIC-SMOKE.txt`. The Cloudflare Cron Trigger is declared in `hala-booking/service/wrangler.toml`; a scheduled run was not separately captured, so only its code path and manual equivalent are verified.
