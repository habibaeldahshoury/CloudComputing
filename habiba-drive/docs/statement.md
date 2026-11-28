# Individual contribution statement (Habiba, Drive Management)

Shared evidence placeholders used below:

* `[REPO_URL]` — **https://github.com/TasneemHazem10/blood_donation-cloud-.git** (`main`, the three feature branches, `v1.0` and the source ZIP are pushed/created; PRs and real per-student commits still pending).
* `[PR_LINK_*]`, `[COMMIT_HASH_*]` — real PR/commit links per contribution.
* `[EVIDENCE: ...]` — screenshot, copied request/response, SQL row image or log excerpt.
* `[DEPLOYED_URL]` — **https://bdo-organizer.bdo-organizer.workers.dev** (public Cloudflare URL, not localhost).

## 1. Owned component and functions implemented

Owned component: **Drive Management service** (`habiba-drive/service/`), from organizer screens to drive/slot/report data.

| Function | Source | What it does |
| --- | --- | --- |
| `createDrive(ctx)` | `habiba-drive/service/controllers/drives.js` | Validates input (city must be Cairo, area one of 12 Cairo areas), geocodes `<venue>, Cairo, Egypt` with an area-centre fallback, stores a drive with owner and `scheduled` status |
| `updateDrive(ctx)` / `changeStatus(ctx)` / `deleteDrive(ctx)` | same | Owner-checked edit, legal status transitions (cancel/complete with cross-service side effects), guarded delete |
| `createSlot(ctx)` / `updateSlot(ctx)` / `deleteSlot(ctx)` | same | Slot CRUD with time/capacity rules, overlap detection and booked-seat guard |
| `listDrives(ctx)` / `getDrive(ctx)` | same | Public list with city/area/status/date filters, optional `near` radius search, slot availability summary |
| `getReport(ctx)` / `listReports(ctx)` | same, `habiba-drive/service/services/driveRules.js` | Builds fill/turnout/no-show rates from Booking stats, stores snapshot, lists snapshots |
| `reserveSeat(ctx)` / `releaseSeat(ctx)` | same | Internal atomic seat reserve/release for Booking |
| `filterDrives` / `filterNear` / `buildReport` / `validateDriveInput` / `validateSlotInput` / `assertNoOverlap` | `habiba-drive/service/services/driveRules.js` | Pure business rules used by the controllers |
| `saveReportSnapshot(report)` | `habiba-drive/service/services/s3.js` | Writes CSV snapshot to S3 when `REPORTS_BUCKET` is set, otherwise records database-only storage |

Function list is present in source and exercised by `npm test` / Floci smoke. Git evidence placeholder: `[EVIDENCE: function list linked to [PR_LINK_HABIBA_DRIVE] and [COMMIT_HASH_HABIBA_DRIVE]]`. A local repo exists but links must be created, not invented.

## 2. Frontend work

Implemented the organizer area in `habiba-drive/frontend/organizer.js` and the drive search page in `habiba-drive/frontend/drive-search.js`:

* Organizer dashboard listing only drives whose `organizerId` equals the logged-in user.
* "New drive" form (title, fixed city Cairo, Cairo area dropdown, venue, date, description) calling `POST /api/drives`; the drives search has an Area dropdown (`habiba-drive/frontend/areas.js`).
* Slots tab: add slot, view `booked/capacity`, delete unbooked slot.
* Tab bar that hosts the Bookings and Emails tabs; their content is Hala's `hala-booking/frontend/organizer-tabs.js`.
* Report tab: generate a turnout report and display rates plus storage location.
* Cancel drive / delete cancelled drive controls with confirmation dialogs from `common/frontend/js/ui.js`.

Evidence placeholder: `[EVIDENCE: screenshots of #/organizer with create form, slots table and report tab]`, `[PR_LINK_HABIBA_FRONTEND]`.

## 3. Backend/API work

Routes registered in `habiba-drive/service/routes.js` (16 total):

| Public / organizer | Internal |
| --- | --- |
| `GET /api/health/drive`, `GET /api/drives`, `GET /api/drives/areas`, `POST /api/drives`, `GET /api/drives/:id`, `PUT /api/drives/:id`, `PATCH /api/drives/:id/status`, `DELETE /api/drives/:id`, `POST/PUT/DELETE /api/drives/:id/slots[...]`, `GET /api/drives/:id/report`, `GET /api/drives/:id/reports` | `GET /internal/drives/:id`, `POST /internal/drives/:id/slots/:slotId/reservation`, `DELETE /internal/drives/:id/slots/:slotId/reservation` |

Runtime files: `server.js` (Express, port 3001), `lambda.js` (serverless-http + DynamoDB), `worker.js` (Cloudflare Worker + Neon). All use the same routes and controllers via `common/shared/router.js`.

Drive routes are verified by `npm test` / Floci smoke; capture placeholder: `[EVIDENCE: one curl/Postman request and response per row in common/docs/api.md section 2]`.

## 4. Data operations

| Table | Create | Read | Update | Delete | Search |
| --- | --- | --- | --- | --- | --- |
| `bdo_drives` | `put` in `createDrive` | `get`, `all` | `update` in edit/status | `remove` after cancellation & zero bookings | `all` + in-memory city/status/date filter |
| `bdo_slots` | `put` in `createSlot` | `get`, `all` | `update`, atomic `reserveSeat(±1)` | `remove` when `booked = 0` | `search('bdo_slots','driveId')` |
| `bdo_reports` | `put` snapshot | `all` via search | — | `remove` with drive | `search('bdo_reports','driveId')` |
| `bdo_geocodes` | `put` from `geocode()` | `get` by normalised place | — | — | cache lookup by key |

S3 snapshot: `reports/<driveId>/<reportId>.csv` on Floci only.

Evidence placeholder: `[EVIDENCE: SQL editor/DynamoDB console screenshots of drive, slot and report rows before/after operations]`.

## 5. Input validation and error handling

* Drive fields: title 3–120, venue 3–160, city must be Cairo, area must be one of the 12 Cairo areas, real `YYYY-MM-DD` date, description ≤ 1000 (`driveRules.validateDriveInput`); `?area=` filter rejects unknown areas with `400`.
* Slots: `HH:MM` times, start before end, integer capacity 1–200, no overlap (`validateSlotInput`, `assertNoOverlap`).
* Query filters: `status` enum, `dateFrom/dateTo` valid, `radius` 1–500 km; `near` geocode failure → `502`.
* Authorization: `401` without JWT or with wrong internal key, `403` for non-organizer, `409` for non-owner/non-editable state/full slot/overlap, `404` for missing drive, `400` for validation errors. All responses use `common/shared/errors.js` envelope.

Verified by local and Floci smoke, which cover 400/401/403/404/409 cases; capture placeholder: `[EVIDENCE: 400/401/403/404/409 responses for DRV-07..DRV-13]`.

## 6. Tests

Automated cases DRV-01–DRV-14 are in `common/docs/testing.md` (health, create, slot add, filters, report, missing field, unknown id, wrong owner, overlap, full slot, cancel/delete, future completion, Cairo-only city and area rules). They are implemented in `habiba-drive/tests/drive-api.test.js`, `habiba-drive/tests/drive-rules.test.js` and `common/tests/integration.test.js` with `node --test` and Supertest; `npm test` reports 60 tests, 60 pass, 0 fail across all nine test files.

Verified by `npm test` (60/60 overall) and local + Floci smoke (22/22 each), plus the public Cloudflare/Neon run in `evidence/PUBLIC-SMOKE.txt` (drive create, slot create, report with `storage:"database"`). DRV-05 additionally has live external-API evidence in `evidence/DRV-05-live-geocode.txt` (real Nominatim coordinates, cached rows and a `?near=` result with `distanceKm`).

## 7. Integration work

* Called by Booking for seat reserve/release and drive lookup (internal key); Drive never overbooks because of the conditional update in all three store drivers.
* Calls Booking `GET /internal/drives/:id/stats` for reports and `POST /internal/drives/:id/cancellations` when a drive is cancelled.
* Calls OpenStreetMap Nominatim through `habiba-drive/service/external/geo.js`, caching coordinates in `bdo_geocodes`.
* Writes report CSV to S3 via `habiba-drive/service/services/s3.js` on the Floci deployment.

Verified by local + Floci smoke for the internal seat/report/email flow; capture placeholder remains `[EVIDENCE: request/response pair for one internal call in each direction + GEOCODE/S3 log line]`.

## 8. Important technical decisions

1. **One controller set, three runtimes** — Express/Lambda/Worker entry points all mount the same `routes.js`, so behaviour cannot drift.
2. **Atomic seat change in the database** (`UPDATE ... BETWEEN 0 AND capacity`) rather than read-modify-write in the application.
3. **JSON document tables** with one logical table per entity, so SQLite, DynamoDB and Neon share the same store interface.
4. **Ownership + status rules in `driveRules.js`** instead of trusting the client; organizer id comes from the JWT, never the request body.
5. **Geocoding failures are non-fatal** for drive creation but explicit (`502`) for `?near=` search.

Evidence placeholder: `[EVIDENCE: code links [COMMIT_HASH_HABIBA_RULES], [COMMIT_HASH_HABIBA_STORE]]`.

## 9. Significant difficulties and fixes

1. **SQLite "database is locked" while three local services initialised the same file.** Fixed by enabling WAL, a 5-second busy timeout and `synchronous=NORMAL` in `common/shared/store/sqlite.js` (see `common/docs/notes.md`).
2. **Port 8080 was already taken on the development machine.** Moved the website to **http://localhost:8090** in `common/infra/scripts/dev-all.js` and updated `CORS_ORIGINS`; the three APIs stayed on 3001/3002/3003. The seed script's final message was also corrected to 8090.
3. **Floci geocode cache table.** Added `bdo_geocodes` to `habiba-drive/infra/drive.sh`; the verified deployment creates nine DynamoDB tables and the cache is available. DRV-05 now has a live `?near=` capture outside `TEST_MODE=1` in `evidence/DRV-05-live-geocode.txt`.
4. **CORS origin differs per deployment** (8090 local, 4566 Floci, Workers static-asset URL on Cloudflare). Handled with the `CORS_ORIGINS` env var; on the public deployment it is set to `https://bdo-organizer.bdo-organizer.workers.dev` and verified by the `Access-Control-Allow-Origin` health-check header in `evidence/PUBLIC-DEPLOYMENT.txt`.
5. **Drives had to move to Cairo, and plain area geocoding was wrong.** Older drives were in Kuwait City. The API now only accepts Cairo areas, and `habiba-drive/infra/migrate-cairo.js` moved the existing drives (1 on Floci, 16 on the public Neon database; `evidence/CAIRO-MIGRATION.txt`). Looking up "Downtown, Cairo" in Nominatim returned a guest house and "Heliopolis, Cairo" the ancient site, and adding the area to a venue made real places (Cairo Tower) unfindable, so the venue is geocoded as `<venue>, Cairo, Egypt` with `countrycodes=eg` and falls back to a fixed area-centre table.

Evidence: `evidence/E2E-04-home.png` and `evidence/E2E-04-drives.png` show the SPA running on **http://localhost:8090** with `3/3 services online`; the pre-fix WAL error log screenshot is still a placeholder.
