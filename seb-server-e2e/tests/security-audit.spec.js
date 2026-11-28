// @ts-check
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

test.describe('Deep Security & Validation Audit Probes', () => {
  test('TC-AUD-01: Password policy rejects trivial/weak password on User Account creation', async ({ page }) => {
    const uniqueSuffix = Date.now();
    const weakUser = `e2e_weak_${uniqueSuffix}`;
    const weakPass = '123'; // Trivial 3-char numeric password

    await login(page);
    await page.goto('/user-account/create');

    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    await page.getByLabel('Username *').fill(weakUser);
    await page.getByLabel('Name *', { exact: true }).fill('Weak');
    await page.getByLabel('Last Name *').fill('Pass');
    await page.getByLabel('Password *', { exact: true }).fill(weakPass);
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill(weakPass);

    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').last().click();

    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1500);

    // Log whether the weak password was rejected or accepted
    const stillOnCreate = page.url().includes('/user-account/create');
    console.log(`[TC-AUD-01] Trivial password ("123") rejected? ${stillOnCreate}`);
    expect(stillOnCreate).toBe(true);
  });

  test('TC-AUD-02: Inspect OAuth token storage location (localStorage vs HttpOnly cookies)', async ({ page, context }) => {
    await login(page);

    const cookies = await context.cookies();
    const storage = await page.evaluate(() => ({
      localKeys: Object.keys(localStorage),
      sessionKeys: Object.keys(sessionStorage),
      hasTokenInLocal: JSON.stringify(localStorage).toLowerCase().includes('token'),
      hasTokenInSession: JSON.stringify(sessionStorage).toLowerCase().includes('token'),
    }));

    console.log('[TC-AUD-02] Cookies count:', cookies.length, '| Storage:', JSON.stringify(storage));
    expect(cookies.length + storage.localKeys.length + storage.sessionKeys.length).toBeGreaterThan(0);
  });

  test('TC-AUD-03: Direct API bypass as Exam Supervisor is rejected with 403 Forbidden', async ({ page }) => {
    const uniqueSuffix = Date.now();
    const supUser = `e2e_apisup_${uniqueSuffix}`;
    const supPass = 'Supervisor@123';

    // Create Exam Supervisor
    await login(page);
    await page.goto('/user-account/create');
    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    await page.getByLabel('Username *').fill(supUser);
    await page.getByLabel('Name *', { exact: true }).fill('ApiSup');
    await page.getByLabel('Last Name *').fill('User');
    await page.getByLabel('Password *', { exact: true }).fill(supPass);
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill(supPass);
    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item', { hasText: 'Exam Supervisor' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1200);

    // Log out and log in as Exam Supervisor
    await page.getByRole('button', { name: 'Profile' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await login(page, supUser, supPass);

    // Extract OAuth access token from browser storage and call admin APIs directly
    const accessToken = await page.evaluate(() => {
      for (const store of [localStorage, sessionStorage]) {
        for (const k of Object.keys(store)) {
          const val = store.getItem(k);
          if (val && k.toLowerCase().includes('token')) {
            try {
              const parsed = JSON.parse(val);
              if (parsed.access_token) return parsed.access_token;
            } catch {
              return val;
            }
          }
        }
      }
      return null;
    });

    const headers = accessToken ? { Authorization: `Bearer ${accessToken}` } : {};
    const usersResp = await page.request.get('/api/admin-api/v1/useraccount', { headers });
    const instResp = await page.request.post('/api/admin-api/v1/institution', {
      headers,
      data: { name: `Bypassed Inst ${uniqueSuffix}` },
    });

    console.log(`[TC-AUD-03] Supervisor GET /useraccount -> ${usersResp.status()} | POST /institution -> ${instResp.status()}`);
    expect([401, 403]).toContain(usersResp.status());
    expect([401, 403]).toContain(instResp.status());
  });

  test('TC-AUD-04: Repeated failed login attempts rate-limiting / lockout check', async ({ page }) => {
    await page.goto('/login');
    const statuses = [];

    for (let i = 1; i <= 6; i++) {
      const respPromise = page.waitForResponse((r) => r.url().includes('/oauth/token'));
      await page.getByPlaceholder('Username *').fill('super-admin');
      await page.getByPlaceholder('Password *').fill(`wrong-pass-${i}`);
      await page.getByRole('button', { name: 'Sign in' }).click();
      const resp = await respPromise;
      statuses.push(resp.status());
    }

    console.log('[TC-AUD-04] 6 consecutive failed login HTTP statuses:', statuses);
    // Check if rate limiting (429) or lockout occurred
    const rateLimited = statuses.includes(429) || statuses.includes(423);
    console.log('[TC-AUD-04] Rate limiting / lockout triggered?', rateLimited);
    expect(rateLimited).toBe(true);
  });

  test('TC-AUD-05: Exam Supervisor API enumeration across admin endpoints', async ({ page }) => {
    const uniqueSuffix = Date.now();
    const supUser = `e2e_enum_${uniqueSuffix}`;
    const supPass = 'Supervisor@123';

    // Create Exam Supervisor
    await login(page);
    await page.goto('/user-account/create');
    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();
    await page.getByLabel('Username *').fill(supUser);
    await page.getByLabel('Name *', { exact: true }).fill('Enum');
    await page.getByLabel('Last Name *').fill('User');
    await page.getByLabel('Password *', { exact: true }).fill(supPass);
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill(supPass);
    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item', { hasText: 'Exam Supervisor' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1000);

    await page.getByRole('button', { name: 'Profile' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await login(page, supUser, supPass);

    const token = await page.evaluate(() => {
      const raw = localStorage.getItem('auth___sebAccessToken');
      try { return JSON.parse(raw)?.access_token || raw; } catch { return raw; }
    });
    const headers = { Authorization: `Bearer ${token}` };

    const endpoints = [
      '/api/admin-api/v1/useraccount',
      '/api/admin-api/v1/institution',
      '/api/admin-api/v1/assessment-tool',
      '/api/admin-api/v1/configuration-node',
      '/api/admin-api/v1/certificate',
    ];

    const results = {};
    for (const ep of endpoints) {
      const r = await page.request.get(ep, { headers });
      let sample = '';
      if (r.status() === 200) {
        const txt = await r.text();
        sample = txt.slice(0, 120);
      }
      results[ep] = { status: r.status(), sample };
    }
    console.log('[TC-AUD-05] Supervisor GET endpoints:', JSON.stringify(results));

    // Assert admin-only endpoints should return 403
    expect([401, 403]).toContain(results['/api/admin-api/v1/institution'].status);
    expect([401, 403]).toContain(results['/api/admin-api/v1/assessment-tool'].status);
    expect([401, 403]).toContain(results['/api/admin-api/v1/certificate'].status);
  });

  test('TC-AUD-06: Self-privilege escalation check via PUT /useraccount', async ({ page }) => {
    const uniqueSuffix = Date.now();
    const supUser = `e2e_esc_${uniqueSuffix}`;
    const supPass = 'Supervisor@123';

    await login(page);
    await page.goto('/user-account/create');
    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();
    await page.getByLabel('Username *').fill(supUser);
    await page.getByLabel('Name *', { exact: true }).fill('Esc');
    await page.getByLabel('Last Name *').fill('User');
    await page.getByLabel('Password *', { exact: true }).fill(supPass);
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill(supPass);
    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item', { hasText: 'Exam Supervisor' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1000);

    await page.getByRole('button', { name: 'Profile' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await login(page, supUser, supPass);

    const token = await page.evaluate(() => {
      const raw = localStorage.getItem('auth___sebAccessToken');
      try { return JSON.parse(raw)?.access_token || raw; } catch { return raw; }
    });
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

    const meResp = await page.request.get('/api/admin-api/v1/useraccount/me', { headers });
    const me = await meResp.json();

    // Attempt to escalate own role to SERVER_ADMIN
    const escResp = await page.request.put('/api/admin-api/v1/useraccount', {
      headers,
      data: { ...me, userRoles: ['SERVER_ADMIN'] },
    });
    console.log(`[TC-AUD-06] Self-escalation PUT /useraccount -> ${escResp.status()}`);
    expect([401, 403]).toContain(escResp.status());
  });

  test('TC-AUD-07: HTTP Security Headers check (CSP, X-Frame-Options, X-Content-Type-Options)', async ({ page }) => {
    const resp = await page.goto('/login');
    const headers = resp ? resp.headers() : {};
    const summary = {
      csp: headers['content-security-policy'] || null,
      xFrameOptions: headers['x-frame-options'] || null,
      xContentTypeOptions: headers['x-content-type-options'] || null,
    };
    console.log('[TC-AUD-07] Security Headers:', JSON.stringify(summary));
    expect(summary.xFrameOptions || summary.csp).toBeTruthy();
  });
});
