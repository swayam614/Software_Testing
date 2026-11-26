# Multi-Layer Test Automation of SEB Server v3.0 — E2E · API · Security · CI

**Course:** CSE731 — Software Testing (Term I, 2026–27), IIIT Bangalore
**Team:** Devdeep Sarkar (MT2025042) · Swayam Palrecha (MT2025126)
**Application Under Test:** Safe Exam Browser Server ([`SafeExamBrowser/seb-server`](https://github.com/SafeExamBrowser/seb-server) v3.0-stable, MPL-2.0)
**Report:** [`MT2025042_MT2025126.pdf`](MT2025042_MT2025126.pdf)

This repository holds our **independent** test suite for SEB Server. We do not own or modify the upstream
application; we test the running full-stack deployment from a black-box browser **and** API perspective.

## Layers of testing
| Layer | Tooling | What it checks |
| :-- | :-- | :-- |
| Functional / Cross-browser E2E | Playwright (Chromium, Firefox, WebKit) | Auth, CRUD, 6-step wizard, negative & network-fault cases — **69/69 pass** |
| Database persistence | Playwright + direct MariaDB `SELECT` (`db-helper.js`) | Row-level verification of create/update/delete |
| Security audit | Playwright | 14 probes — surfaced a **High-severity BFLA** + 5 more findings (OWASP/CWE-classified) |
| **API layer** | **Postman + Newman** | 13 chained OAuth2/REST requests re-verifying auth, CRUD and the BFLA finding at the HTTP level |
| **CI/CD** | **GitHub Actions** | Boots the full 4-container stack and runs every suite on each push |

## Repository structure
```text
├── MT2025042_MT2025126.pdf            # Final project report (submission)
├── README.md
├── .github/workflows/ci.yml           # CI: boot stack + run E2E + security + API
├── documentation/
│   ├── BUG_REPORTS.md                 # Bug & security finding catalogue
│   └── TRACEABILITY_MATRIX.md         # Requirements -> test mapping
├── screenshots/                       # Captured PNG evidence
├── latex_overleaf/                    # LaTeX source of the report
└── seb-server-e2e/
    ├── tests/                         # Playwright specs + helpers
    ├── postman/                       # API collection + environment (Newman)
    ├── playwright.config.js
    └── package.json
# seb-server-setup/  (upstream MPL-2.0 deployment — cloned separately, see below)
```

## Quick start
```bash
# 1. Get the upstream deployment (not vendored here)
git clone https://github.com/SafeExamBrowser/seb-server-setup.git
cd seb-server-setup && git checkout v3.0-stable && cd docker/demo
docker compose up -d           # wait ~30-60s for MariaDB + Flyway migrations
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:80/login   # expect 200

# 2. Install the test suite
cd ../../../seb-server-e2e
cp .env.example .env
npm install
npx playwright install chromium firefox webkit

# 3. Run everything
npm run test:functional        # 23 tests x 3 browsers
npm run test:security          # 14 security probes (Chromium)
npm run test:api               # 13 API requests via Newman
# or: npm run test:all
```

Reports land in `seb-server-e2e/reports/{functional,security,api}/`.

> Default demo credentials are `super-admin` / `admin`; the OAuth2 client is `guiClient` / `somePW`.
> These are demo-only — never use them in production.
