# Client-CA Form Portal

A portal where a client sends **Form A**, the CA firm fills it, the client approves it, and the approved data can be downloaded as XML — Form A for the client and Form B (auto-generated from the *same* approved data, no double entry) for the CA firm.

> **Important:** This portal **never logs in to the Income Tax portal**. Each side downloads its XML file and uploads it by hand on the Income Tax portal, then marks "Uploaded" here.

> **Schema note:** The exact names of Form A and Form B were not confirmed in the process document. Once confirmed, the final form fields and XML format must be matched to the Income Tax portal's official schema. The current XML uses sensible generic CA fields and is well-formed and XML-escaped.

## Flow

`Submitted -> Filled by CA -> Sent to Client -> Approved -> Uploaded (per side) -> Fully Complete`

1. Client creates a submission (Form A) with basic details.
2. CA fills the financial fields and sends it back — status becomes **Sent to Client**.
3. Client **Approves** (data is then locked — no further fill/edit) or **Returns for correction** with a comment (status **Returned**, CA can fill again).
4. Only after approval: **Form A XML** (client) and **Form B XML** (CA) downloads are available.
5. Client marks Form A uploaded, CA marks Form B uploaded. When both are done, status becomes **Fully Complete**.

Every transition is recorded in the submission's **status history** (who — user id/role/name — action, timestamp), visible in the submission detail.

Access: each client sees **only their own** submissions; the CA firm sees all clients and submissions. Country, timezone and currency (INR, EUR, USD, AED, SGD and others) are supported as fields on the client profile and each submission.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| CA firm | ca@firm.example | CaFirm@123 |
| Client — Germany (EUR, Europe/Berlin) | germany@example.com | Client@123 |
| Client — UAE (AED, Asia/Dubai) | uae@example.com | Client@123 |
| Client — Singapore (SGD, Asia/Singapore) | singapore@example.com | Client@123 |
| Client — India (INR, Asia/Kolkata) | india@example.com | Client@123 |

Seed data includes 4 sample submissions, one per client, at different stages: Submitted, Sent to Client, Approved, and Fully Complete.

## Run

Backend (port 4000):

```bash
cd backend
npm install
npm start          # seeds backend/data/db.json on first run
curl http://localhost:4000/api/health
```

Frontend (port 5173):

```bash
cd frontend
npm install
npm run dev        # or: npm run build
```

API base URL is configured with `VITE_API_URL` (default `http://localhost:4000`). See `backend/.env.example` and `frontend/.env.example`.

## API

- `POST /api/auth/login`, `GET /api/auth/me`
- `POST /api/submissions`, `GET /api/submissions`, `GET /api/submissions/:id`
- `PUT /api/submissions/:id/fill` (CA only)
- `POST /api/submissions/:id/approve` (owner client only, only from Sent to Client)
- `POST /api/submissions/:id/return` (owner client only, with reason)
- `GET /api/submissions/:id/xml/form-a`, `GET /api/submissions/:id/xml/form-b` (only after approval)
- `POST /api/submissions/:id/mark-uploaded` (client = Form A, CA = Form B; only after approval)
- `GET /api/health`

## Tests (QA)

Plain Node test runner, no framework — unit tests for the XML generator, status-transition rules and validation helpers, plus integration tests running the full API flow over HTTP against an ephemeral server with a temporary in-memory store:

```bash
cd backend
npm test
cd ../frontend
npm run build
```

## Stack

- Backend: Node.js + Express, JWT (`jsonwebtoken`), `bcryptjs`, JSON file store (`backend/data/db.json`, gitignored; tests use an in-memory store and never touch real data).
- Frontend: React + Vite, plain CSS, no extra UI libraries.
