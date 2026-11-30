# Claims Frontend

React + TypeScript prototype for the diploma insurance-claims microservice application.

## Start

Install Node.js 20+ first, then from this directory:

```bash
npm install
npm run dev
```

Open the Vite address shown in the terminal.

By default the UI uses synthetic demo data. To connect to a Quarkus REST API, create `.env.local`:

```env
VITE_API_BASE_URL=http://localhost:8080
```

Expected endpoints:

- `GET /api/requests`
- `POST /api/requests`
- `PATCH /api/requests/{id}/status`
