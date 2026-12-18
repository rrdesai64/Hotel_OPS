# API summary

Base URL `http://localhost:8080`. JSON in and out. Dates are `yyyy-MM-dd`. Enum values are upper case as listed.

| Method | Path | Purpose | Success | Typical errors |
|---|---|---|---|---|
| GET | `/api/dashboard` | Counts, occupancy, arrivals, departures, delayed, upcoming, rooms requiring cleaning, room board | 200 | |
| GET | `/api/room-types?q=` | List / search room types (with room count) | 200 | |
| GET | `/api/room-types/{id}` | One room type | 200 | 404 |
| POST | `/api/room-types` | Create | 201 + Location | 400 validation, 409 duplicate name |
| PUT | `/api/room-types/{id}` | Update | 200 | 400, 404, 409 |
| DELETE | `/api/room-types/{id}` | Delete if unused | 204 | 404, 409 in use |
| GET | `/api/rooms?q=&status=&roomTypeId=&active=` | List / filter rooms | 200 | 400 bad enum |
| GET | `/api/rooms/availability?from=&to=&roomTypeId=&guests=&excludeReservationId=` | Rooms free for every night in [from, to) | 200 | 400 (`to` must be after `from`, range over 60 nights, guests outside 1-10, missing params) |
| GET | `/api/rooms/{id}` | One room | 200 | 404 |
| POST | `/api/rooms` | Create (status defaults READY, active true) | 201 | 400, 409 duplicate number |
| PUT | `/api/rooms/{id}` | Update; `roomStatus` / `active` null = unchanged; `active:false` deactivates | 200 | 400 (OCCUPIED by hand), 409 (occupied room, live bookings) |
| DELETE | `/api/rooms/{id}` | Delete if no history | 204 | 409 has history |
| GET | `/api/guests?q=` | Search by name, code, phone, email or ID reference. `identityReference` is masked (`****0001`) | 200 | 400 (`q` over 100 chars) |
| GET | `/api/guests/{id}` | One guest, full identity number | 200 | 404 |
| POST | `/api/guests` | Register (blank `guestCode` = generated `GST-######`) | 201 | 400, 409 duplicate code |
| PUT | `/api/guests/{id}` | Update | 200 | 400, 404, 409 |
| DELETE | `/api/guests/{id}` | Delete if no reservations | 204 | 409 |
| GET | `/api/reservations?q=&status=&guestId=&roomId=` | List / search | 200 | |
| GET | `/api/reservations/{id}` | One reservation | 200 | 404 |
| POST | `/api/reservations` | Book (`guestId, roomId, checkInDate, checkOutDate, guestCount`); total computed | 201 | 400 dates / guest count, 409 overlap / inactive / out of service |
| PUT | `/api/reservations/{id}` | Modify. CONFIRMED: anything; CHECKED_IN: check-out date and guest count only | 200 | 400, 409 |
| POST | `/api/reservations/{id}/check-in` | CONFIRMED → CHECKED_IN; room → OCCUPIED | 200 | 409 (too early, room not Ready, wrong status) |
| POST | `/api/reservations/{id}/check-out` | CHECKED_IN → CHECKED_OUT; room → CLEANING; checkout cleaning task | 200 | 409 |
| POST | `/api/reservations/{id}/cancel` | CONFIRMED → CANCELLED (record kept) | 200 | 409 |
| DELETE | `/api/reservations/{id}` | Delete a CANCELLED reservation | 204 | 409 |
| GET | `/api/housekeeping-tasks?q=&status=&roomId=&reservationId=&date=&assignedTo=` | List / filter tasks (`overdue` flag included) | 200 | |
| GET | `/api/housekeeping-tasks/{id}` | One task | 200 | 404 |
| POST | `/api/housekeeping-tasks` | Create (always PENDING) | 201 | 400 (reservation of another room) |
| PUT | `/api/housekeeping-tasks/{id}` | Update; optional `taskStatus` moves it forward | 200 | 409 completed task |
| POST | `/api/housekeeping-tasks/{id}/start` | PENDING → IN_PROGRESS (Ready room → Cleaning) | 200 | 409 |
| POST | `/api/housekeeping-tasks/{id}/complete` | → COMPLETED (last open task on a Cleaning room → Ready) | 200 | 409 |
| DELETE | `/api/housekeeping-tasks/{id}` | Delete a PENDING task | 204 | 409 |

Enums: `RoomStatus` READY, OCCUPIED, CLEANING, OUT_OF_SERVICE · `BookingStatus` CONFIRMED, CHECKED_IN, CHECKED_OUT, CANCELLED ·
`TaskStatus` PENDING, IN_PROGRESS, COMPLETED · `TaskType` CHECKOUT_CLEANING, DAILY_CLEANING, DEEP_CLEANING, INSPECTION ·
`IdentityType` PASSPORT, NATIONAL_ID, DRIVING_LICENSE, OTHER.

Malformed JSON, wrong date format or an unknown enum value returns 400 with a message, never a 500.

Limits on every endpoint: request bodies ≤ 64 KB (else **413**); `q` search text ≤ 100 characters; ids must be numeric.
Every `/api` response carries `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
`Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` and `Cache-Control: no-store`.
