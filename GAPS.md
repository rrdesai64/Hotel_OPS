# Gaps to close

Everything the brief requires is built and tested (see [docs/TESTING.md](docs/TESTING.md)). This file lists what is
still open, who should close it, and how. Last reviewed: 18 December 2026.

**Priority**
- **P1, submission:** close before handing in.
- **P2, before real use:** close before anyone other than you uses the system, or before it leaves your computer.
- **P3, improvement:** worth doing, but nothing breaks without it.

## P1: Submission

| # | Gap | Owner | How to close | Effort |
|---|---|---|---|---|
| 1 | The brief's **student details table** (group/team, name, register number, course/batch, submission date) is empty. | You | Fill in the table at the top of the submission document. | 5 min |
| 2 | The submission document's **"[Insert screenshot here]" slots** and the **Actual result** column are not filled. | You (or ask Claude to assemble the report) | Place the files from `docs/screenshots/` per the table in `README.md` → "Evidence for the submission". Copy the Pass results from `docs/TESTING.md`. | 30 min |
| 3 | **Source code is not on GitHub yet.** | You | From `hotel-ops/`: `git init`, `git add .`, `git commit -m "Hotel reservation and housekeeping system"`, create an empty repository on GitHub, then `git remote add origin <url>` and `git push -u origin main`. The `.gitignore` already excludes `node_modules`, `target`, `dist` and `.env`. | 10 min |
| 4 | **Screenshot 7 comes from newman** (Postman's command-line runner) and curl, not the Postman app. | You, if your marker expects the Postman window | Import `postman/hotel-ops.postman_collection.json` into Postman, run the collection, and capture the run summary plus one request/response for each of GET, POST, PUT and DELETE. | 10 min |

## P2: Before real use

| # | Gap | Why it matters | How to close | Effort |
|---|---|---|---|---|
| 5 | **No login or roles.** The brief excludes security. | Anyone who can reach port 8080 can read guest data and cancel or delete records. | Add Spring Security (session or JWT), with roles FRONT_DESK, HOUSEKEEPING and MANAGER mapped to endpoints, plus an Angular login page and route guards. | 2-3 days |
| 6 | **Spring Boot 3.5 / Spring Framework 6.2 are past free support.** Three OSV advisories remain; none is reachable in this app (details in `docs/DEPENDENCY-SCAN.md`). | New Spring CVEs will not be fixed for free on this line. | Upgrade to Spring Boot 4.1 (Spring Framework 7): rename starters (for example `spring-boot-starter-web` → `spring-boot-starter-webmvc`), apply the Jackson 3 changes, re-run all tests, then drop the Tomcat and Jackson version pins. | 1-2 days |
| 7 | **No pagination; lists are filtered in memory.** | Reservations and tasks grow forever, so list responses and memory use grow with them. | Move search and filters into repository queries (Spring Data `Specification` or `@Query`), accept `page` / `size` / `sort`, return `Page<T>`, and add paging controls to the Angular tables. | 1 day |
| 8 | **No rate limiting.** | Unlimited requests per client. | Rate limit at a reverse proxy (nginx `limit_req`) or add Bucket4j in the backend. | 2 hours |
| 9 | **Database connection is set up for a local machine.** The JDBC URL uses `useSSL=false`, and the app user has `ALL` on `hotel_ops`. | Unencrypted traffic and broad privileges if the database moves to another server. | Enable TLS (`sslMode=REQUIRED`). Grant the app `SELECT, INSERT, UPDATE, DELETE` only, and run `schema.sql` as an administrator during deployment. | 1 hour |
| 10 | **No schema migrations.** `schema.sql` runs on every start (`CREATE TABLE IF NOT EXISTS`). | Later column changes will not be applied to an existing database. | Add Flyway: move `schema.sql` to `db/migration/V1__init.sql` and put each later change in a new `V2__...` file. | 2 hours |
| 11 | **Identity numbers are stored as plain text.** Lists already show them masked (`****0001`). | A database leak exposes document numbers. | Encrypt the column with a JPA `AttributeConverter` and a key from an environment variable or secrets manager. Exact-match search then needs a separate hash column. | 3 hours |
| 12 | **No audit trail.** The brief allows audit fields only if approved. | You cannot tell who changed a booking or when. | With approval: add `created_at`, `updated_at` and `updated_by` (Spring Data auditing). This becomes useful once login exists (gap 5). | 2 hours |

## P3: Improvements

| # | Gap | How to close | Effort |
|---|---|---|---|
| 13 | Backend tests mock the database. JPQL, constraints and the double-booking lock are proven only by the Postman suite against MySQL. | Add Testcontainers MySQL integration tests (overlap, check-out → task, concurrent booking of the same room). | 4 hours |
| 14 | No Angular unit tests. The UI is covered by the 18-check browser walkthrough, which is not part of the repository. | Add component tests for the reservation form and housekeeping board, and commit a Playwright end-to-end spec. | 1 day |
| 15 | No continuous integration. | A GitHub Actions workflow running `./mvnw verify` (with a MySQL service container), `npm ci && npm run build`, and newman against the started backend. | 2 hours |
| 16 | Accessibility is built in (labelled fields, keyboard focus, `aria-live` messages, a status cue beyond colour) but has not been audited. | Run axe or Lighthouse and test with a screen reader (NVDA or VoiceOver). | 3 hours |
| 17 | Tested only in Chromium, at desktop width and 390 px. | Check Firefox, Safari and a tablet width. | 1 hour |
| 18 | "Today" is the local date of the server and of the browser. | Add a configured hotel time zone (`app.timezone`) and use it on both sides. | 2 hours |
| 19 | Pricing is base rate × nights only, with no taxes (GST), discounts or seasonal rates. Dynamic pricing is out of scope in the brief. | If needed: a tax-rate setting, applied and shown as a separate line on the reservation. | 4 hours |

## Already closed

For traceability, these were found and fixed during the build:

| Gap | Fix | Proof |
|---|---|---|
| Tomcat 10.1.55 (about 60 CVEs fixed in later releases) | Pinned to 10.1.63 | `docs/DEPENDENCY-SCAN.md` |
| Jackson 2.21.4 (12 OSV advisories, 5 High) and Log4j API 2.24.3 (1) | Pinned to 2.21.10 and 2.25.6 | OSV re-scan: 13 of 15 advisories cleared |
| Unlimited request body size (a 5 MB body was read into memory) | 64 KB cap, 413 response, also for chunked uploads | Postman folder 8 |
| Unvalidated search and availability parameters | Search length, guest count and range limits, returning 400 with field errors | Postman folder 8 |
| No security headers | nosniff, DENY framing, no-referrer, CSP and no-store on every API response | Postman folder 8 |
| Identity numbers shown in full in guest lists | Masked to the last 4 characters; full value only on the detail and edit pages | Postman folder 8, unit tests |
| Page horizontally scrollable on phones | Grid fixes, checked at 390 px on 10 pages | Browser walkthrough check 17 |
| "No invalid row saved" was asserted but not proven | 12 invalid requests, with database row counts compared before and after | `docs/TESTING.md` |
| README lacked problem, objective, users, scope and workflow | Sections added | `README.md` |
| No step-by-step installation guide, and Maven had to be installed | `INSTALL.md` written; Maven wrapper added | This file's sibling `INSTALL.md` |
