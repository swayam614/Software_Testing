# Requirements Traceability Matrix (CSE731 Final Project)

Maps every requirement in the official problem statement (`CSE731-final-project-T1-2026-27.pdf`)
to the concrete test artifact(s) that satisfy it.

**Team:** Devdeep Sarkar (MT2025042) · Swayam Palrecha (MT2025126)
**AUT:** Safe Exam Browser Server v3.0-stable · **Repo:** https://github.com/swayam614/Software_Testing

| # | Problem-statement requirement | Satisfied by | Evidence |
| :-- | :-- | :-- | :-- |
| R1 | Full-fledged web app (UI + app server + DB) | SEB Server: Vue 3/Nginx + Spring Boot (Java 21) + MariaDB, 4 Docker containers | `seb-server-setup/docker/demo` |
| R2 | User registration / authentication E2E | `auth.spec.js` (TC-AUTH-01/02/03); `API-AUTH-01/02` | `reports/functional`, `reports/api` |
| R3 | Add/edit records → database updates | `crud-workflows.spec.js`, `extended-coverage.spec.js` (TC-CRUD-01/02/03, TC-DB-01); `API-FUNC-03/04` | MariaDB SELECT via `db-helper.js` |
| R4 | Critical workflow across the app | 6-step Exam Template wizard (`exam-template-wizard.spec.js`, TC-WIZ-01/02) | `reports/functional` |
| R5 | Client-side technique (bypass / session-data) for negative + edge | `client-side-negative.spec.js`, `rbac-security.spec.js` (TC-NEG-01/02, TC-RBAC-01, TC-AUD-02/03/05) | Bearer-token bypass, storage tamper |
| R5a | — handles network failures | TC-NEG-05 (abort), TC-NEG-06 (HTTP 500), TC-NEG-09 (timeout) via `page.route()` | `reports/functional` |
| R5b | — unauthorized access | TC-NEG-01, TC-RBAC-01, TC-AUD-11, `API-SEC-01` | `reports/security`, `reports/api` |
| R5c | — form validation errors | TC-NEG-03/04/07, TC-SEC-02, TC-WIZ-02 | `reports/functional` |
| R6 | Automation with Playwright / Selenium / Cypress (+ Postman) | Playwright `@playwright/test` 1.65.1 **and** Postman/Newman API suite | `playwright.config.js`, `postman/` |
| R6a | No AI agents / agentic frameworks used for testing | Plain deterministic Playwright + Newman scripts only | source tree |
| R7 | Doc: architecture diagram | Report §2.3 (TikZ container diagram) | `MT2025042_MT2025126.pdf` |
| R8 | Doc: testing problems considered | Report §1.2 objectives, §4 methodology | report |
| R9 | Doc: tool choice justification | Report §4.2 (Playwright vs Selenium vs Cypress) | report |
| R10 | Doc: browser-compatibility details | Report §7 (Chromium/Firefox/WebKit, 69/69) | `reports/functional` |
| R11 | Testing artifacts: list of test cases | Report §6 (37 cases) + this matrix | report |
| R12 | Testing artifacts: bug reports | `documentation/BUG_REPORTS.md` + report §9 (6 findings) | report |
| R13 | Summary of executed tests with pass/fail rates | Report §7; raw `results.json` (69/69 pass, 8 pass/6 exposed) | `reports/*/results.json` |
| R14 | Repository with source + dependency install + test cases | Public GitHub repo + `README.md` + `package.json` | repo |
| R15 | Report named with roll numbers, single PDF | `MT2025042_MT2025126.pdf` | repo root |

**Beyond the brief (differentiators):** independent API-layer suite (Postman/Newman), a GitHub Actions
CI pipeline that boots the full stack and runs every suite on each push, direct MariaDB SQL verification,
and an OWASP/CWE-classified security audit with a confirmed High-severity BFLA finding.
