# Hotel Room Reservation and Housekeeping System

Front-desk and housekeeping application for a **single hotel**: room types, rooms, guests, reservations with a
date-range availability check, check-in / check-out, and housekeeping tasks that drive room readiness.

Built to the project brief: **Angular** UI → **Spring Boot** REST API → **MySQL** (InnoDB).

## Problem
Independent hotels often manage room inventory, guest details, reservations and housekeeping with paper logs or
separate spreadsheets. Front-desk staff cannot see at a glance which rooms are available, occupied, being cleaned
or out of service. That leads to double bookings, guests checked into rooms that are not clean, and cleaning that
is not tracked.

## Objective
One application for the front desk and housekeeping of a single hotel, where:
- reservations are checked against real availability, so the same room is never double-booked;
- check-in and check-out update the room's status automatically;
- every check-out becomes a cleaning task, and a room returns to Ready only when its cleaning is complete;
- managers see occupancy, arrivals, departures and cleaning work on one dashboard.

## Target users
| User | Main pages |
|---|---|
| Front-desk staff | Reservations (with availability check), guest registration and search, check-in / check-out |
| Housekeeping coordinators | Housekeeping task board, room status view |
| Hotel operations managers | Dashboard, room and room type inventory |

## Scope
**In scope:** room types and rooms, guest profiles, reservations with date-range availability, check-in and
check-out, housekeeping tasks and room readiness, and a dashboard. One hotel.

**Out of scope (per the brief):** online payment and payment gateways, channel-manager integration, login and
security, dynamic pricing, taxes, and multi-property support.

## Workflow
1. **Set up inventory.** A manager creates room types (rate, maximum guests) and rooms (number, floor, type).
2. **Register the guest.** The front desk registers a new guest or finds an existing one by name, phone, code or ID.
3. **Book.** The front desk picks dates and a guest count. The system lists only rooms free for every night,
   calculated from overlapping Confirmed and Checked-in reservations, and prices the stay (nights × rate).
4. **Modify or cancel.** A confirmed booking can change dates, room or guests, or be cancelled, which releases the room.
5. **Check in.** On the arrival day, if the room is Ready, the booking becomes Checked in and the room Occupied.
6. **Check out.** The booking becomes Checked out, the room becomes Cleaning, and a checkout cleaning task is created.
7. **Clean.** Housekeeping assigns, starts and completes the task. When the last open task is done, the room is Ready again.
8. **Monitor.** The dashboard shows occupancy, today's arrivals and departures, delayed stays, rooms needing cleaning
   and overdue tasks.

| Layer | Technology |
|---|---|
| Frontend | Angular 22.3 (standalone components, Router, reactive forms, HttpClient services), Bootstrap 5.3 + custom CSS |
| Backend | Spring Boot 3.5.16, Java 17+, Spring Web, Spring Data JPA, Bean Validation |
| Database | MySQL 8, InnoDB, schema in `database/schema.sql` |
| Testing | JUnit 5 + Mockito (21 tests), Postman collection (80 requests, 128 assertions), Playwright UI walkthrough (18 checks) |

## Run it

Full step-by-step guide for Windows, macOS and Linux, with troubleshooting: **[INSTALL.md](INSTALL.md)**.

In short (needs Java 17+, Node 22.22.3+ or 24.15+, MySQL 8; Maven is included as `mvnw`):

```bash
# 1. MySQL, as an administrator
#    CREATE DATABASE hotel_ops; CREATE USER 'hotel_app'@'localhost' IDENTIFIED BY '...';
#    GRANT ALL ON hotel_ops.* TO 'hotel_app'@'localhost';
# 2. Backend on :8080 (tables and sample data are created on first start)
cd backend && DB_USERNAME=hotel_app DB_PASSWORD='...' ./mvnw spring-boot:run
# 3. Frontend on :4200, in a second terminal
cd frontend && npm ci && npm start
```

Open gaps (submission tasks and production hardening) are tracked in **[GAPS.md](GAPS.md)**.

## Business rules

| Rule | Where enforced |
|---|---|
| Availability is calculated from overlapping **CONFIRMED / CHECKED_IN** reservations, not from `roomStatus`. Inactive and Out-of-service rooms are never offered. | `RoomService.availability`, `ReservationRepository.findBusyRoomIds` |
| Overlapping active reservations for the same room are rejected (409). Stays are half-open: a guest leaving on the 20th and another arriving on the 20th do not overlap. | `ReservationService.assertNoOverlap` + row lock on the room (`PESSIMISTIC_WRITE`) so two clerks cannot double-book |
| Check-out date after check-in; check-in not in the past; max 60 nights; guest count ≤ room type's max occupancy. | `ReservationService.validateStay / validateGuestCount` |
| Total = nights × room type base rate, computed by the server (never accepted from the client). | `ReservationService.price` |
| Check-in: CONFIRMED only, on/after arrival day and before departure day, room must be **Ready** → room becomes **Occupied**. | `ReservationService.checkIn` |
| Check-out: CHECKED_IN only → room becomes **Cleaning** and a **checkout cleaning** task is created (or the room's open task is upgraded and linked). | `ReservationService.checkOut`, `HousekeepingService.createOrUpdateCheckoutTask` |
| Housekeeping flow is forward-only: Pending → In progress → Completed. Starting work on a Ready room marks it Cleaning. Completing the **last** open task on a Cleaning room makes it **Ready**. Occupied rooms are never changed by housekeeping. | `HousekeepingService.transition` |
| A room becomes Occupied only through check-in, and an occupied room's status cannot be set by hand. | `RoomService` |

### Delete, cancel and deactivate rules

| Record | Permitted | Refused (409) |
|---|---|---|
| Room type | Delete when no room uses it | In use by rooms |
| Room | Delete when it has no reservation or task history; otherwise **deactivate** | Deactivate while occupied or with upcoming active bookings |
| Guest | Delete when they have no reservations | Has reservations |
| Reservation | **Cancel** (CONFIRMED → CANCELLED, record kept, dates released); delete only once CANCELLED | Cancel after check-in; delete when not cancelled; edit when checked out or cancelled |
| Housekeeping task | Delete while PENDING | Started or completed tasks |

After check-in, only the check-out date and guest count can be changed (extend or shorten a stay).

## API
Full endpoint list with status codes: [`docs/API.md`](docs/API.md). Errors share one JSON shape:

```json
{ "timestamp": "...", "status": 409, "error": "Conflict",
  "message": "Room 305 is already reserved for part of 2026-12-21 to 2026-12-24",
  "path": "/api/reservations", "fieldErrors": { "roomId": "Room 305 is already reserved ..." } }
```
The Angular forms place `fieldErrors` under the matching field.

## Tests
| Suite | Command | Result |
|---|---|---|
| Backend unit tests (business rules, fixed clock, ID masking) | `cd backend && ./mvnw test` | 21 / 21 pass |
| API tests (Postman collection; needs the backend running) | `npx newman run postman/hotel-ops.postman_collection.json` (or import into Postman and run the folders in order) | 80 requests, 128 / 128 assertions pass |
| UI walkthrough in Chromium against the real stack | see [`docs/TESTING.md`](docs/TESTING.md) | 18 / 18 checks pass |

The section 9 test table with actual results is in [`docs/TESTING.md`](docs/TESTING.md).

## Evidence for the submission (brief section 7)
`docs/screenshots/`:

| Brief | File(s) |
|---|---|
| 1 Project setup | `01-project-structure.png` |
| 2 Home / dashboard | `02-dashboard.png`, `14-mobile-dashboard.png` |
| 3 Create | `03a-create-form.png`, `03b-created-record.png` |
| 4 Read / list | `04a-searchable-list.png`, `04b-detail-page.png` |
| 5 Update | `05a-availability-check.png`, `05b-update-form.png`, `05c-updated-persisted.png` |
| 6 Delete / status | `06a-cancel-confirm.png`, `06b-after-cancel.png`, `06c-room-deactivated.png` |
| 7 API / backend | `07a-postman-newman-summary.png`, `07b-api-get-post-put-delete.png` |
| 8 Database | `08-database-evidence.png` (tables, engine, foreign keys, joined rows, FK refusal), `08b-mysql-persistence-restart.png` (data survives a backend restart) |
| Extra | `09-invalid-input.png`, `10-overlap-unavailable.png`, `11-checkout-task.png`, `12-housekeeping-board.png`, `13-room-status-view.png` |

Screenshot 7 shows the collection run through **newman** (Postman's command-line runner) and curl, not the Postman
desktop app. If your marker expects the Postman window, import `postman/hotel-ops.postman_collection.json` and capture one run.

ER diagram: `docs/er-diagram.png` (source `er-diagram.dot`, also `.svg`). Solid lines are mandatory one-to-many
relationships; the dashed line is the optional `reservation → housekeeping_task` relationship (nullable FK).

## Security hardening

Checked on 18 December 2026. Probes were run against the running API.

| Area | Status |
|---|---|
| SQL injection | Not possible: every query is fixed JPQL with bound parameters, and search text is never part of a query. Injection strings are stored and searched as plain text. |
| XSS | Angular escapes all bound values; no `innerHTML` or sanitizer bypasses. API responses send `X-Content-Type-Options: nosniff` and a `default-src 'none'` CSP. |
| Error leakage | No stack traces or SQL in any error response. Database constraint errors are masked. |
| Mass assignment | Requests bind to dedicated request records. The total is always computed by the server, and statuses only change through the workflow endpoints. |
| Request size | Bodies over **64 KB** are refused with 413 before being read, whether their length is declared or chunked (`ApiHardeningFilter`). |
| Parameter abuse | Search text ≤ 100 characters, availability guests 1-10, availability range ≤ 60 nights, typed ids. All return 400 with `fieldErrors`. |
| Response headers | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Content-Security-Policy`, `Cache-Control: no-store` on every `/api` response. |
| Personal data | Guest lists return identity document numbers masked to the last 4 characters (`****0001`). The full number is only returned by `GET /api/guests/{id}` for verification and editing. |
| CORS | Only `http://localhost:4200` (configurable via `app.cors.allowed-origins`). |
| Dependencies | Full OSV scan of all 475 packages ([`docs/DEPENDENCY-SCAN.md`](docs/DEPENDENCY-SCAN.md)): npm 0 advisories. Pinned Tomcat **10.1.63**, Jackson **2.21.10** and Log4j API **2.25.6**, which cleared 13 of 15 OSV advisories plus ~60 Tomcat CVEs. The 3 remaining Spring Framework advisories need server-side views, SSE or XSLT, none of which the app uses. |
| Frontend resources | List requests, search debounces and the availability timer are cancelled when the user leaves a page. |

## Known limitations
The full list, with owners and how to close each item, is in [GAPS.md](GAPS.md).

- **No login or roles**, by design of the brief. Anyone who can reach port 8080 can read and change everything. Do not expose this API beyond a trusted network as is.
- **Spring Framework 6.2.19 is past free support.** Three OSV advisories remain (`EscapedErrors` XSS, SSE fragment corruption, `XsltView` SSRF). All need features this app does not use; details in `docs/DEPENDENCY-SCAN.md`. They are fixed only in Spring 7, so the permanent fix is upgrading to Spring Boot 4.1. Re-scan whenever dependencies change.
- **No rate limiting and no pagination.** Fine for one hotel; put the API behind a reverse proxy with rate limits if it faces untrusted clients.
- **Local database settings.** The JDBC URL uses `useSSL=false` for a local MySQL; enable TLS if the database is on another machine. The setup grants the app user ALL on `hotel_ops`. For production, grant `SELECT, INSERT, UPDATE, DELETE` and run `schema.sql` as an admin.
- "Today" is the server's local date and the browser's local date; run both in the same timezone.
- Pricing is base rate × nights. No taxes (GST is not applied), discounts or seasonal rates.
- Lists are filtered in memory without pagination, which is fine for one hotel's volume but not for thousands of reservations.
- Unit tests mock the repositories. Database behaviour (JPQL, constraints, locks) is verified by the Postman suite against MySQL, not by a Maven integration test.
- The brief's student details table (name, ID, batch, date) is for you to fill in.
