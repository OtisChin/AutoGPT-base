# AutoGPT REDEEM Backend

Backend wrapper for `https://upi.iceaix.com/upi`.

## Run

```bash
npm install
npm run dev
```

Configure `.env` from `.env.example`.

`ICE_UPI_ACCESS_TOKEN` is the access password required by the upstream UPI site. It is sent to upstream as `X-Access-Token`.
`FRONTEND_ORIGIN` accepts comma-separated origins, for example `http://localhost:3001,http://localhost:3002`.
`DATABASE_PATH` defaults to `./data/autogpt.sqlite`.
`ADMIN_TOKEN` protects the backend admin page data API.

The frontend should set:

```bash
NEXT_PUBLIC_BACKEND_API_BASE_URL=http://localhost:4000
```

## API

- `POST /redeem` creates a local job, validates each CDK upstream, submits each CDK/token pair to upstream, then polls order status.
- `GET /redeem/:jobId` returns mapped job and item status.
- `GET /redeem/:jobId/events` streams job status via SSE.
- `POST /redeem/:jobId/items/:itemId/recheck` triggers upstream recheck when an upstream order exists.
- `GET /redeem/records` returns recent local jobs.
- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, and `POST /auth/logout` persist users, sessions, and auth events.
- `GET /admin` serves the admin page. Admin APIs require `X-Admin-Token`.

## Persistence

SQLite stores:

- users and password hashes
- sessions and login/logout events
- redeem jobs and item status updates

Access tokens are not stored; only the final 6 characters are kept for traceability.

## Status mapping

- `POST /api/upi/redeem` maps to local `validating_cdk` / `cdk_invalid`.
- `POST /api/upi/orders` maps to local `submitting_order` and stores `upstreamOrderId`.
- `GET /api/upi/orders/:id` maps upstream `extracting`, `awaiting_scan`, `scanned`, `success`, `failed`, and `expired` into local item status.
