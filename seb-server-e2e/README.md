# SEB Server E2E Test Suite (`seb-server-e2e`)

Independent Playwright automation suite for **Safe Exam Browser Server (SEB Server v3.0-stable)**.

## Prerequisites
- Node.js v18+ (tested on Node.js v26)
- Running SEB Server demo stack (`http://localhost:80`) via `seb-server-setup/docker/demo`

## Installation
```bash
cp .env.example .env
npm install
npx playwright install chromium firefox webkit
```

## Environment Configuration (`.env.example`)
- `BASE_URL`: Target SEB Server GUI URL (default `http://localhost`)
- `SEB_ADMIN_USER` / `SEB_ADMIN_PASS`: Demo admin credentials (`super-admin` / `admin`)
- `DB_CONTAINER`: Docker MariaDB container name (default `seb-server-demo-db`)
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: MariaDB verification settings

## Test Discovery & Execution
```bash
# Verify planned test counts
npm run list:functional   # 69 tests (23 declarations x 3 browsers)
npm run list:security     # 14 tests (14 declarations x Chromium)

# Execute suites separately (preserves separate HTML, JSON, and log artifacts)
npm run test:functional
npm run test:security

# View HTML reports
npm run report:functional
npm run report:security
```

## Output Artifacts
- Functional results: `reports/functional/results.json`, `reports/functional/html/`, `reports/functional/execution.log`
- Security results: `reports/security/results.json`, `reports/security/html/`, `reports/security/execution.log`
