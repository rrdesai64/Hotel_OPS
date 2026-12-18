# Testing and results

All results below come from runs on 18 December 2026 against the real stack: Spring Boot 3.5.16 on Java 21,
MySQL 8.0.46, Angular 22.3 in Chromium.

## Brief section 9: project-specific scenarios

| Scenario | How it was verified | Result |
|---|---|---|
| Create a room type, room and guest | Postman folders 1-3; UI walkthrough ("Garden Studio", room 305, Kavya Rao) | Pass |
| Reserve a room for a date range and verify it is unavailable for overlapping dates | Postman "Book room for day+10 to day+13" then "Room unavailable for overlapping dates"; UI: room 305 not offered for an overlapping range | Pass |
| Attempt an overlapping reservation and verify rejection | Postman "Reject overlapping reservation" → 409 with `fieldErrors.roomId`; unit test `overlappingActiveReservationIsRejected` | Pass |
| Check in and check out a guest; verify room and housekeeping status | Postman folder 5 (Occupied → Cleaning, checkout cleaning task created); UI: check-in from dashboard, check-out from detail page | Pass |
| Complete housekeeping and verify the room becomes Ready | Postman "Complete cleaning" → task COMPLETED, room READY; UI: room 202 Ready after "Mark complete" | Pass |

## Brief section 9: common test table

| Test case | Steps / input | Expected result | Actual result |
|---|---|---|---|
| Create/read | Register guest Kavya Rao; open list (search "kavya") and detail page | Record persists and is displayed | **Pass** (`03b`, `04a`, `04b` screenshots) |
| Update | Shorten reservation from 3 to 2 nights; reload the page | Updated value persists after refresh (total ₹12,600 → ₹8,400) | **Pass** (`05b`, `05c`) |
| Delete/status | Cancel a confirmed reservation; deactivate room 305; delete unused room / room type / guest (Postman) | Status changes or record removed as designed | **Pass** (`06a`-`06c`, Postman folder 7) |
| Invalid input | Guest form with blank name, phone "abc", bad email, blank ID; API: missing fields, malformed JSON, unknown enum, rate 0, floor 500, reversed dates, "10/02/2027" date, 9 guests, invalid update | Field-level validation errors; no row saved | **Pass**: 12 / 12 rejected with 400; MySQL row counts identical before and after; rejected update left the guest unchanged (`09-invalid-input.png`; Postman 400 cases) |
| Business rule | Overlapping booking; check-in while room is Cleaning; delete guest with bookings; deactivate room with upcoming booking | Rejected with 409 and a clear message | **Pass** (Postman folders 4, 5, 7) |

## Suites

| Suite | Count | Result |
|---|---|---|
| JUnit (`ReservationServiceTest`, `HousekeepingServiceTest`, `GuestResponseTest`) | 21 tests | 21 passed |
| Postman collection via newman (`docs/newman-run.txt`), including folder 8 "Security hardening" | 80 requests, 128 assertions | 0 failures |
| Playwright UI walkthrough (`docs/ui-e2e-results.json`) | 18 checks, including no horizontal scroll at 390 px | 18 passed on two consecutive clean runs |

The only browser console errors during the UI run are the two deliberate 409 responses (duplicate room type and
deleting a guest who has bookings).

## Security probes (after hardening)

| Probe | Result |
|---|---|
| `' OR '1'='1`, `UNION SELECT`, `DROP TABLE` in search and filter parameters | 200 with no rows, or 400; tables intact |
| Guest named `Robert'); DROP TABLE guest;--` | Stored as text, nothing executed |
| 5 MB JSON body, declared length / chunked | 413 in about 3 ms / 6 ms (before the fix: read fully, then 400) |
| Availability `1900-01-01` to `9999-12-31`, `guests=-5`, 101-character search | 400 with field errors |
| Unknown path, wrong method, wrong media type, non-numeric id | 404 / 405 / 415 / 400, no stack traces |
| Preflight from `https://evil.example` | 403 |
| Response headers | nosniff, DENY, no-referrer, CSP, no-store present |
| Guest list vs detail | `****0001` vs `X0000001`; the edit form loads the full value |

## Invalid input leaves the database unchanged

12 invalid requests were sent across all five entities. Each was rejected with 400, and the MySQL row counts were
identical before and after (`room_type=6 room=14 guest=9 reservation=13 task=8`).

| Request | Status |
|---|---|
| Guest with missing fields / malformed values / broken JSON / unknown identity type | 400 / 400 / 400 / 400 |
| Room type with rate 0 and max guests 11 | 400 |
| Room on floor 500 / without a room type | 400 / 400 |
| Reservation with reversed dates / `10/02/2027` date / 9 guests in a 2-guest room | 400 / 400 / 400 |
| Housekeeping task without a room | 400 |
| Update of guest 1 with blank name and invalid phone | 400; the stored row is unchanged |
