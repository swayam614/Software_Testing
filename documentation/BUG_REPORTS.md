# Bug & Security Finding Catalogue

> **Responsible Disclosure Note:** No upstream GitHub issues or public advisories have been submitted automatically. `BUG-SEC-01` and `BUG-SEC-06` should be reviewed and, if verified on the latest upstream `SafeExamBrowser/seb-server` release, reported privately via GitHub Security Advisories rather than public issues.

---

## Classification Summary

| ID | Title | Classification | Severity | Test Case |
| :--- | :--- | :--- | :---: | :--- |
| `BUG-SEC-01` | Inconsistent Backend RBAC on Admin `GET` List Endpoints (BFLA) | **Confirmed Authorization Vulnerability** | High | `TC-AUD-03`, `TC-AUD-05` |
| `BUG-SEC-06` | Access Token Remains Valid Server-Side After UI Logout | **Security Weakness** (CWE-613) | Medium | `TC-AUD-10` |
| `BUG-SEC-03` | OAuth2 Tokens Stored in `localStorage` Instead of `HttpOnly` Cookies | **Security Design Weakness** (CWE-922) | Low–Medium | `TC-AUD-02` |
| `BUG-SEC-04` | Missing HTTP Security Headers on Demo `seb-guiservice` | **Configuration Issue** | Low | `TC-AUD-07` |
| `BUG-SEC-02` | No Rate-Limiting Observed Within 6 Failed Login Attempts | **Unconfirmed Hypothesis / Hardening Observation** | Low / Info | `TC-AUD-04` |
| `BUG-SEC-05` | Weak Default Credentials & Plain HTTP in `docker/demo` | **Informational** (Demo Config) | Info | Config Review |
| `BUG-FUN-01` | Transient Firefox Login Redirect Timeout Under Sequential Fault Injection | **Test-Isolation / Timing Artifact** | Low | `TC-CRUD-01` (prior run) |

---

## Detailed Reports

### `BUG-SEC-01`: Inconsistent Backend RBAC on Admin `GET` List Endpoints (BFLA)
- **Classification:** Confirmed Authorization Vulnerability (CWE-285 / OWASP API5:2023)
- **Severity:** High
- **Environment:** SEB Server `v3.0-stable` (`seb-demo-webservice` + `seb-guiservice`, Docker demo)
- **Preconditions:** Valid authenticated `Exam Supervisor` account.
- **Steps to Reproduce:**
  1. Log in as `Exam Supervisor` via `/login`.
  2. Navigate to `/institution/create` in the UI → Vue router blocks access with `403`.
  3. Extract `auth___sebAccessToken` from `localStorage` and send `GET` requests to `/api/admin-api/v1/useraccount`, `/api/admin-api/v1/institution`, `/api/admin-api/v1/configuration-node`, and `/api/admin-api/v1/certificate`.
- **Expected Result:** All admin-only endpoints reject `Exam Supervisor` with `403 Forbidden`.
- **Actual Result:** `/certificate` returns `403`, `/useraccount/{uuid}` returns `403` (`TC-AUD-12`), and `POST` write endpoints return `403` (`TC-AUD-09`), **but** `GET /useraccount` (`200`, `number_of_pages: 5`), `GET /institution` (`200`, `number_of_pages: 4`), and `GET /configuration-node` (`200`) return paginated cross-tenant records.
- **Impact:** Any `Exam Supervisor` can bypass UI guards and enumerate all users, institutions, and configuration nodes across the server.
- **Reproducibility:** 100% reproducible (`TC-AUD-03`, `TC-AUD-05`).
- **Evidence:** `screenshots/03_supervisor_ui_403.png`, `screenshots/05_bfla_api_evidence.png`, `reports/security/results.json`.
- **Relevant API:** `/api/admin-api/v1/useraccount`, `/api/admin-api/v1/institution`, `/api/admin-api/v1/configuration-node`.
- **GitHub Issue / Advisory Draft:** *Not submitted. Recommend private disclosure via `SafeExamBrowser/seb-server` Security Advisories after verifying on latest `master`.*

---

### `BUG-SEC-06`: Access Token Remains Valid Server-Side After UI Logout
- **Classification:** Security Weakness (CWE-613: Insufficient Session Expiration)
- **Severity:** Medium
- **Environment:** SEB Server `v3.0-stable`
- **Preconditions:** Authenticated user session.
- **Steps to Reproduce:**
  1. Log in and capture `auth___sebAccessToken` from `localStorage`.
  2. Click **Profile → Log out** in the UI (redirects to `/login`, clears `localStorage`).
  3. Send `GET /api/admin-api/v1/useraccount/me` with the captured `Bearer` token.
- **Expected Result:** `401 Unauthorized` (server-side token revocation on logout).
- **Actual Result:** Returns **`200 OK`** with user profile data (`TC-AUD-10`), whereas `POST /oauth/token` with `grant_type=refresh_token` returns `400 Bad Request` (`TC-AUD-14`).
- **Impact:** If an access token is leaked prior to logout, it remains valid until natural token expiration.
- **Reproducibility:** 100% reproducible (`TC-AUD-10`).
- **Evidence:** `screenshots/06_tokens_and_logout_bypass.png`, `reports/security/results.json`.
- **GitHub Issue / Advisory Draft:** *Not submitted (for private review).*

---

### `BUG-SEC-03`: OAuth2 Tokens Stored in `localStorage`
- **Classification:** Security Design Weakness (CWE-922)
- **Severity:** Low–Medium (requires XSS or malicious extension to exploit; XSS escaping verified in `TC-SEC-01`)
- **Related Test Case:** `TC-AUD-02` (`0` cookies, 5 `localStorage` keys).
- **Evidence:** `screenshots/06_tokens_and_logout_bypass.png`.

---

### `BUG-SEC-04`: Missing HTTP Security Headers on Demo `seb-guiservice`
- **Classification:** Configuration Issue (local demo Nginx container)
- **Severity:** Low (production reverse proxies may add headers; not observed in `docker/demo`)
- **Related Test Case:** `TC-AUD-07` (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options` all `null` on `http://localhost/login`).

---

### `BUG-SEC-02`: No Rate-Limiting Observed Within 6 Failed Login Attempts
- **Classification:** Unconfirmed Hypothesis / Hardening Observation
- **Severity:** Low / Informational (6 failed attempts returning `401` does not prove absence of rate limiting at higher thresholds or in production WAF/reverse-proxy deployments)
- **Related Test Case:** `TC-AUD-04` (`[401, 401, 401, 401, 401, 401]`).
- **Evidence:** `screenshots/04_bruteforce_no_ratelimit.png`.

---

### `BUG-SEC-05`: Weak Default Credentials & Plain HTTP in `docker/demo`
- **Classification:** Informational (Intentional Demo Configuration)
- **Severity:** Informational (`super-admin`/`admin`, `SEBSERVER_PWD=somePW`, HTTP `:80`, exposed MariaDB `:3307`). Not a production bug; production uses `docker/prod/bundled_ssl`.

---

### `BUG-FUN-01`: Transient Firefox Login Redirect Timeout (Resolved)
- **Classification:** Test-Isolation / Timing Artifact (not an application defect)
- **Severity:** Low
- **Details:** Observed once in an earlier sequential run of `TC-CRUD-01` immediately after `TC-NEG-06`. In the isolated functional run (`npm run test:functional`), Firefox passed **23/23 (100.0%)** with `0` failures and `0` timeouts.

---

## Complete Security Probe Classification (14 Tests)

Each security probe in `security-audit.spec.js` and `security-audit-extended.spec.js` is classified strictly as:
1. **Passed — attack blocked**
2. **Failed — security weakness reproduced**
3. **Inconclusive — insufficient evidence**
4. **Informational — configuration or design observation**

| Test ID | Objective | Attack / Probe | Expected Behavior | Actual Behavior | HTTP Status / Response | Evidence | Final Classification | Recommended Remediation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-AUD-01` | Enforce password strength on user creation | Submit trivial password `"123"` | Creation rejected; stay on form | Form validation/server rejects `"123"` | UI stays on `/user-account/create` | `reports/security/results.json` | **Passed — attack blocked** | Maintain policy |
| `TC-AUD-02` | Audit OAuth2 token storage mechanism | Inspect `document.cookie` & `localStorage` | `HttpOnly` cookies | `0` cookies; 5 `localStorage` keys (`auth___sebAccessToken`, etc.) | `0` cookies; `5` storage keys | `06_tokens_and_logout_bypass.png` | **Informational — configuration or design observation** | Migrate tokens to `HttpOnly`, `Secure`, `SameSite=Lax` cookies |
| `TC-AUD-03` | Prevent BFLA on `GET /useraccount` | Call `GET /api/admin-api/v1/useraccount` as `Exam Supervisor` | `403 Forbidden` | Returns paginated user accounts | `200 OK` (`number_of_pages: 5`) | `05_bfla_api_evidence.png` | **Failed — security weakness reproduced** | Enforce `@PreAuthorize` role check on `GET /useraccount` |
| `TC-AUD-04` | Check login brute-force rate limiting | Send 6 failed logins to `/oauth/token` | `429` or lockout | All 6 return `401` (no lockout within 6 tries) | `[401, 401, 401, 401, 401, 401]` | `04_bruteforce_no_ratelimit.png` | **Inconclusive — insufficient evidence** | Configure/verify rate limiting (`429`) at gateway/auth layer |
| `TC-AUD-05` | Prevent BFLA enumeration across admin `GET` endpoints | Probe `/institution`, `/configuration-node`, `/certificate` as `Exam Supervisor` | `403 Forbidden` on all | `/certificate` returns `403`; `/institution` & `/configuration-node` return `200` | `200 OK` (`/institution`, `/configuration-node`); `403` (`/certificate`) | `05_bfla_api_evidence.png` | **Failed — security weakness reproduced** | Apply uniform `@PreAuthorize` checks across all admin `GET` controllers |
| `TC-AUD-06` | Prevent self-privilege escalation | `PUT /useraccount` adding `SERVER_ADMIN` role | `403 Forbidden` | Request rejected with `400` (probe expected `403`) | `400 Bad Request` | `reports/security/results.json` | **Passed — attack blocked** | Optionally return `403` instead of `400` for clarity |
| `TC-AUD-07` | Verify HTTP security headers on GUI | Inspect `CSP`, `X-Frame-Options`, `X-Content-Type-Options` on `http://localhost/login` | Security headers present | All 3 headers `null` on local demo Nginx | `CSP: null`, `XFO: null`, `XCTO: null` | `reports/security/results.json` | **Informational — configuration or design observation** | Add `CSP`, `X-Frame-Options`, `X-Content-Type-Options` in Nginx |
| `TC-AUD-08` | Verify cross-tenant isolation | `Institutional Admin A` queries `Institution B` | `403` or tenant-filtered | Access denied / filtered to own institution | `403` / tenant-filtered | `reports/security/results.json` | **Passed — attack blocked** | Maintain tenant isolation |
| `TC-AUD-09` | Verify supervisor write-operation blocking | `Exam Supervisor` sends `POST` to `/institution`, `/useraccount`, `/exam-template` | `403 Forbidden` | All write requests rejected | All `403 Forbidden` | `reports/security/results.json` | **Passed — attack blocked** | Maintain write-level RBAC |
| `TC-AUD-10` | Verify server-side access token revocation on logout | Replay `auth___sebAccessToken` on `GET /useraccount/me` after UI logout | `401` / `403` | Token still accepted until JWT expiry | `200 OK` | `06_tokens_and_logout_bypass.png` | **Failed — security weakness reproduced** | Revoke access token server-side on logout (`/oauth/revoke`) |
| `TC-AUD-11` | Verify unauthenticated API protection | Send unauthenticated `GET` to admin APIs | `401 Unauthorized` | All endpoints reject request | All `401 Unauthorized` | `reports/security/results.json` | **Passed — attack blocked** | Maintain OAuth2 filter |
| `TC-AUD-12` | Prevent IDOR on user accounts by UUID | `Exam Supervisor` requests `GET /useraccount/{super-admin-uuid}` | `403 Forbidden` | Access denied | `403 Forbidden` | `reports/security/results.json` | **Passed — attack blocked** | Maintain UUID-level RBAC |
| `TC-AUD-13` | Check CORS & Actuator/OpenAPI exposure | Send untrusted `Origin`; probe `:8080`/`:8090` actuator/docs | No reflection; `401` | Untrusted `Origin` not reflected; actuator/docs require auth | `ACAO: null`; all `401` | `reports/security/results.json` | **Passed — attack blocked** | Maintain CORS & Actuator security |
| `TC-AUD-14` | Verify refresh token invalidation on logout | Replay `auth___sebRefreshToken` at `/oauth/token` after UI logout | Rejected (`400`/`401`) | Refresh token rejected | `400 Bad Request` | `reports/security/results.json` | **Passed — attack blocked** | Maintain refresh-token revocation |
