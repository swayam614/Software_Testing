# API-Layer Test Suite (Postman + Newman)

Independent OAuth2 + REST API test collection for **SEB Server v3.0-stable**, complementary to the
Playwright browser E2E suite. It tests the backend **directly at the HTTP layer** (no browser),
which is exactly where the headline **BFLA** authorization gap lives.

## Files
- `SEB-Server-API.postman_collection.json` — 13 chained requests (auth, CRUD, security probes).
- `SEB-Server-demo.postman_environment.json` — all host/credential variables.

## Run (headless, via Newman)
```bash
cd seb-server-e2e
# SEB Server demo stack must be running (see repo README)
npm run test:api
# HTML report -> reports/api/html/index.html ; JSON -> reports/api/results.json
```

Or import both JSON files into the Postman desktop app and hit **Run collection**.

## What it covers
| Request | Layer | Purpose |
| :-- | :-- | :-- |
| `API-AUTH-01` | Auth | Super-admin OAuth2 password grant issues an access token (positive) |
| `API-AUTH-02` | Auth | Wrong password rejected `400/401` (negative) |
| `API-FUNC-01` | Functional | `GET /useraccount/me` returns the caller profile |
| `API-FUNC-02` | Functional | `GET /institution` returns paginated records |
| `API-FUNC-03` | CRUD | `POST /institution` creates a record (DB write) |
| `API-FUNC-04` | CRUD | Read-back confirms the new record persisted |
| `API-SEC-01` | Security | Unauthenticated admin call rejected `401` (secure) |
| `API-SEC-02` | Security | Documents missing `X-Frame-Options`/CSP on demo GUI (VULN-04) |
| `API-SEC-03` | Setup | Creates a low-privilege Exam Supervisor account |
| `API-SEC-04` | Auth | Supervisor logs in and receives a token |
| `API-SEC-05` | Security | **BFLA (VULN-01):** supervisor reads `/useraccount`; a `200` confirms the finding |
| `API-SEC-06` | Security | `/certificate` correctly blocks the supervisor `403` (inconsistent RBAC) |
| `API-SEC-07` | Security | Supervisor write `POST /institution` forbidden `403` (secure) |

## Notes
- The collection auto-chains: tokens and created IDs are stored in environment variables as the run proceeds.
- `API-SEC-05`'s assertion intentionally asserts the **secure** expectation (`403`). On the demo stack
  it is expected to fail with `200`, which is the documented evidence of VULN-01 (BFLA). The Newman
  console prints `*** BFLA CONFIRMED ***` when it observes the `200`.
- If `API-AUTH-01` fails, adjust `clientSecret` / `tokenPath` in the environment file to match your
  deployment (the demo uses `guiClient` / `somePW`).
