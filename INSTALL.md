# Installation guide

Step-by-step setup for Windows, macOS and Linux. When you finish you will have three things running:

| Part | Address |
|---|---|
| MySQL database | `localhost:3306`, database `hotel_ops` |
| Spring Boot backend (REST API) | http://localhost:8080/api |
| Angular frontend | http://localhost:4200 |

Allow about 15 minutes, most of it for downloads.

---

## 1. Install the prerequisites

| Tool | Version | Check with | Install |
|---|---|---|---|
| Java JDK | **17 or newer** (21 LTS recommended) | `java -version` | [Eclipse Temurin](https://adoptium.net) · Windows: `winget install EclipseAdoptium.Temurin.21.JDK` · macOS: `brew install --cask temurin@21` · Ubuntu: `sudo apt install openjdk-21-jdk` |
| Node.js | **22.22.3+ or 24.15+** (required by Angular 22) | `node -v` | [nodejs.org](https://nodejs.org) LTS installer · Windows: `winget install OpenJS.NodeJS.LTS` · macOS: `brew install node` · Linux: use [nvm](https://github.com/nvm-sh/nvm) (`nvm install --lts`), because distribution packages are usually too old |
| MySQL Server | **8.0 or newer** | `mysql --version` | [MySQL Installer / Community Server](https://dev.mysql.com/downloads/mysql/) · macOS: `brew install mysql && brew services start mysql` · Ubuntu: `sudo apt install mysql-server` |

You do **not** need to install Maven: the backend includes the Maven wrapper (`mvnw` / `mvnw.cmd`), which downloads
the right Maven version on first use.

Optional: [Postman](https://www.postman.com/downloads/) to run the API tests, [MySQL Workbench](https://dev.mysql.com/downloads/workbench/)
to browse the tables, and Git.

## 2. Get the code

Unzip `hotel-ops.zip`, or clone the repository. You should have:

```
hotel-ops/
├── backend/     Spring Boot API (pom.xml, mvnw)
├── frontend/    Angular app (package.json)
├── database/    schema.sql, sample-data.sql
├── postman/     API test collection
└── docs/        API summary, tests, ER diagram, screenshots
```

## 3. Create the database and its user

Open a MySQL prompt as an administrator:

- **Windows:** Start menu → "MySQL 8.0 Command Line Client", then enter the root password you set during installation.
- **macOS (Homebrew):** `mysql -u root`
- **Ubuntu:** `sudo mysql` (on Ubuntu, `root` logs in through the system account and cannot be used by the app).

Run these lines, replacing `choose-a-password` with a password of your own:

```sql
CREATE DATABASE hotel_ops CHARACTER SET utf8mb4;
CREATE USER 'hotel_app'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL ON hotel_ops.* TO 'hotel_app'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

You do not need to create any tables. The backend creates them on its first start.

## 4. Start the backend

Open a terminal in `hotel-ops/backend` and give the backend the database credentials through environment variables.
The password is never written into a file.

**macOS / Linux**
```bash
export DB_USERNAME=hotel_app
export DB_PASSWORD='choose-a-password'
./mvnw spring-boot:run
```

**Windows PowerShell**
```powershell
$env:DB_USERNAME = "hotel_app"
$env:DB_PASSWORD = "choose-a-password"
.\mvnw.cmd spring-boot:run
```

**Windows Command Prompt**
```bat
set DB_USERNAME=hotel_app
set DB_PASSWORD=choose-a-password
mvnw.cmd spring-boot:run
```

The first run downloads Maven and the libraries, which takes a few minutes. It is ready when you see:

```
Started HotelOpsApplication in ... seconds
Empty database detected - sample data loaded
```

The second line appears only on the very first start. It loads demo data with dates relative to today: 4 room types,
12 rooms, 6 guests, 9 reservations and 6 housekeeping tasks.

**Check:** open http://localhost:8080/api/dashboard in a browser. You should see JSON beginning with `{"today":`.

Leave this terminal open.

## 5. Start the frontend

Open a **second** terminal in `hotel-ops/frontend`:

```bash
npm ci        # installs the exact versions from package-lock.json (first time only)
npm start     # runs ng serve with the /api proxy to localhost:8080
```

It is ready when you see `Local: http://localhost:4200/`. Open **http://localhost:4200**.

## 6. Confirm everything works

With the sample data loaded, run through these checks:

1. **Dashboard:** shows occupancy **30%** (3 of 10 sellable rooms occupied), a room board for floors 1-3, one arrival and one departure today.
2. **Guests → Register guest:** save a guest; you land on their profile page.
3. **Reservations → New reservation:** pick that guest and dates, press **Check availability**, choose a room, save.
4. **Reservation page:** the new booking shows **Confirmed** with its total.
5. Stop the backend (Ctrl+C) and start it again (step 4). The guest and booking are still there, and the sample data is not loaded twice.

If any step fails, see [Troubleshooting](#troubleshooting).

## 7. Run the tests (optional)

| Suite | How | Expected |
|---|---|---|
| Backend unit tests | `cd backend` then `./mvnw test` (Windows: `mvnw.cmd test`) | `Tests run: 21, Failures: 0` |
| API tests from the command line | Backend running, then from `hotel-ops/`: `npx newman run postman/hotel-ops.postman_collection.json` | 80 requests, 128 assertions, 0 failed |
| API tests in Postman | Postman → **Import** → `postman/hotel-ops.postman_collection.json` → open the collection → **Run** (keep the folder order) | All tests pass |

The API tests create their own uniquely named records, so they can run against the sample data and be repeated.

## 8. Look at the database (optional)

In MySQL Workbench, create a connection to `localhost:3306` with user `hotel_app` and your password, then open
schema `hotel_ops`. `database/schema.sql` and `database/sample-data.sql` can also be run from Workbench by hand
against an empty `hotel_ops` database.

---

## Configuration reference

All settings have defaults; set environment variables only to change them.

| Variable | Default | Meaning |
|---|---|---|
| `DB_HOST` | `localhost` | MySQL host |
| `DB_PORT` | `3306` | MySQL port |
| `DB_NAME` | `hotel_ops` | Database name |
| `DB_USERNAME` | `root` | Database user. Set it to `hotel_app` |
| `DB_PASSWORD` | *(empty)* | Database password |
| `SEED_DEMO_DATA` | `true` | Load sample data when every table is empty. `false` starts with an empty system |
| `SERVER_PORT` | `8080` | Backend port. If you change it, also change `target` in `frontend/proxy.conf.json` |

## Start again with fresh sample data

Stop the backend, then in a MySQL prompt as administrator:

```sql
DROP DATABASE hotel_ops;
CREATE DATABASE hotel_ops CHARACTER SET utf8mb4;
```

Start the backend again. It recreates the tables and reloads the sample data.

## Build for deployment (optional)

```bash
cd backend  && ./mvnw package        # creates target/hotel-ops-backend-1.0.0.jar
java -jar target/hotel-ops-backend-1.0.0.jar
cd ../frontend && npm run build      # creates dist/frontend/browser/
```

`npm start` proxies `/api` only in development. In deployment, serve `dist/frontend/browser/` from a web server that
forwards `/api` to the backend and serves `index.html` for unknown paths, for example in nginx:

```nginx
location /api/ { proxy_pass http://127.0.0.1:8080; }
location /     { root /var/www/hotel-ops; try_files $uri $uri/ /index.html; }
```

Read [GAPS.md](GAPS.md) before exposing the system beyond your own computer: it has no login.

---

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `Access denied for user 'root'@'localhost'` when the backend starts | `DB_USERNAME` / `DB_PASSWORD` are not set in **this** terminal, or the backend is using `root`, which Ubuntu blocks for apps. Repeat step 4's `export` / `$env:` lines in the same terminal. |
| `Access denied for user 'hotel_app'@'localhost'` | Wrong password, or step 3 was not completed. Re-run the `CREATE USER` and `GRANT` lines. |
| `Communications link failure` | MySQL is not running. Windows: start the "MySQL80" service in Services. macOS: `brew services start mysql`. Linux: `sudo systemctl start mysql`. |
| `Port 8080 was already in use` | Another program uses 8080. Stop it, or set `SERVER_PORT=8081` and change `frontend/proxy.conf.json` to match. |
| Port 4200 busy | `npm start -- --port 4300`, then open http://localhost:4300. |
| `The Angular CLI requires a minimum Node.js version` | Install Node 22.22.3+ or 24.15+ (step 1), then delete `frontend/node_modules` and run `npm ci` again. |
| `release version 17 not supported` or `UnsupportedClassVersionError` | Java is older than 17. Install JDK 21 and make sure `java -version` shows it. |
| The app shows "Cannot reach the server. Check that the backend is running on port 8080." | The backend terminal is closed or failed to start. Look at its last lines, then fix it using this table. |
| Dashboard dates are one day off | The browser and the backend computer are in different time zones. Run both on the same computer or zone. |
| `./mvnw: Permission denied` (macOS / Linux) | `chmod +x mvnw` |
| Maven or npm cannot download (corporate network) | Configure your proxy: Maven in `~/.m2/settings.xml` (`<proxies>`), npm with `npm config set proxy` / `https-proxy`. |
