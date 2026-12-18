# Frontend (Angular)

```bash
npm install
npm start        # http://localhost:4200, /api proxied to http://localhost:8080
npm run build    # production build in dist/frontend
```

Structure: `src/app/core` (typed models, `ApiClient` wrapping HttpClient with loading and error handling, one service
per REST resource), `src/app/ui` (navigation-independent reusable pieces: status chip, field errors, confirm dialog,
toasts, page header), `src/app/pages` (dashboard, room types, rooms, guests, reservations, housekeeping).
See the root README for the full project.
