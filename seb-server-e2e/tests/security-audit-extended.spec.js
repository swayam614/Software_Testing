// @ts-check
const { test, expect } = require('@playwright/test');
const { login } = require('./helpers');

async function getAccessToken(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('auth___sebAccessToken');
    if (!raw) return null;
    try {
      return JSON.parse(raw)?.access_token || raw;
    } catch {
      return raw;
    }
  });
}

test.describe('Extended Authorization, Tenant Isolation & Session Audit', () => {
  test('TC-AUD-08: Cross-tenant isolation - Institutional Admin A cannot access Institution B', async ({ page }) => {
    const ts = Date.now();
    const adminAUser = `audit_adminA_${ts}`;
    const adminAPass = 'AdminUser@123';

    await login(page, 'super-admin', 'admin');
    const adminToken = await getAccessToken(page);

    // Ensure at least two institutions exist, then pick two from the Institution dropdown
    const allInstResp = await page.request.get('/api/admin-api/v1/institution?page_size=100', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(allInstResp.ok()).toBe(true);
    const allInstJson = await allInstResp.json();
    const instList = allInstJson.content || allInstJson;
    expect(instList.length).toBeGreaterThanOrEqual(2);

    // Create an Institutional Admin belonging ONLY to the first institution in the dropdown
    await page.goto('/user-account/create');
    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(400);
    const firstOption = page.locator('.v-overlay .v-list-item').first();
    const instAName = (await firstOption.innerText()).trim();
    await firstOption.click();

    const instA = instList.find((i) => i.name === instAName) || instList[0];
    const instB = instList.find((i) => i.id !== instA.id);
    expect(instB).toBeTruthy();
    const instBName = instB.name;

    await page.getByLabel('Username *').fill(adminAUser);
    await page.getByLabel('Name *', { exact: true }).fill('AdminA');
    await page.getByLabel('Last Name *').fill('Tenant');
    await page.getByLabel('Password *', { exact: true }).fill(adminAPass);
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill(adminAPass);

    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item', { hasText: 'Institutional Administrator' }).click();

    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1200);

    // Log out and log in as Admin A
    await page.getByRole('button', { name: 'Profile' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await login(page, adminAUser, adminAPass);

    const tokenA = await getAccessToken(page);
    const headersA = {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json',
    };

    const getInstB = await page.request.get(`/api/admin-api/v1/institution/${instB.id}`, { headers: headersA });
    const listInst = await page.request.get('/api/admin-api/v1/institution', { headers: headersA });
    const listUsers = await page.request.get('/api/admin-api/v1/useraccount', { headers: headersA });

    const listInstBody = listInst.ok() ? await listInst.text() : '';
    const listUsersBody = listUsers.ok() ? await listUsers.text() : '';

    console.log(
      `[TC-AUD-08] AdminA GET /institution/${instB.id} -> ${getInstB.status()} | ` +
      `GET /institution -> ${listInst.status()} (contains InstB? ${listInstBody.includes(instBName)}) | ` +
      `GET /useraccount -> ${listUsers.status()} (contains super-admin? ${listUsersBody.includes('super-admin')})`
    );

    expect([401, 403, 404]).toContain(getInstB.status());
    expect(listInstBody.includes(instBName)).toBe(false);
  });

  test('TC-AUD-09: Exam Supervisor cannot perform admin write operations (POST/PUT/DELETE)', async ({ page }) => {
    const ts = Date.now();
    const supUser = `audit_supw_${ts}`;
    const supPass = 'Supervisor@123';

    await login(page, 'super-admin', 'admin');
    await page.goto('/user-account/create');
    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    await page.getByLabel('Username *').fill(supUser);
    await page.getByLabel('Name *', { exact: true }).fill('SupW');
    await page.getByLabel('Last Name *').fill('Audit');
    await page.getByLabel('Password *', { exact: true }).fill(supPass);
    await page.getByRole('textbox', { name: 'Confirm Password *' }).fill(supPass);

    await page.locator('.v-select', { hasText: 'User Role *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item', { hasText: 'Exam Supervisor' }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(1200);

    await page.getByRole('button', { name: 'Profile' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await login(page, supUser, supPass);

    const supToken = await getAccessToken(page);
    const supHeaders = {
      Authorization: `Bearer ${supToken}`,
    };

    const postInst = await page.request.post('/api/admin-api/v1/institution', {
      headers: supHeaders,
      form: { name: `SupCreated_${ts}`, active: 'true' },
    });
    const postUser = await page.request.post('/api/admin-api/v1/useraccount', {
      headers: supHeaders,
      form: { username: `sup_rogue_${ts}`, name: 'Rogue', surname: 'User' },
    });
    const postExamTpl = await page.request.post('/api/admin-api/v1/exam-template', {
      headers: supHeaders,
      form: { name: `SupTpl_${ts}` },
    });

    console.log(
      `[TC-AUD-09] Supervisor POST /institution -> ${postInst.status()} | ` +
      `POST /useraccount -> ${postUser.status()} | ` +
      `POST /exam-template -> ${postExamTpl.status()}`
    );

    expect([401, 403]).toContain(postInst.status());
    expect([401, 403]).toContain(postUser.status());
    expect([401, 403]).toContain(postExamTpl.status());
  });

  test('TC-AUD-10: Access token is invalidated server-side after UI logout', async ({ page }) => {
    await login(page, 'super-admin', 'admin');
    const tokenBeforeLogout = await getAccessToken(page);
    expect(tokenBeforeLogout).toBeTruthy();

    // Logout via UI
    await page.getByRole('button', { name: 'Profile' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login/);

    // Check if the old token still works against /useraccount/me
    const meAfterLogout = await page.request.get('/api/admin-api/v1/useraccount/me', {
      headers: { Authorization: `Bearer ${tokenBeforeLogout}` },
    });
    console.log(`[TC-AUD-10] GET /useraccount/me with token AFTER logout -> ${meAfterLogout.status()}`);
    expect([401, 403]).toContain(meAfterLogout.status());
  });

  test('TC-AUD-11: Unauthenticated requests to admin APIs return 401 Unauthorized', async ({ page }) => {
    const endpoints = [
      '/api/admin-api/v1/useraccount',
      '/api/admin-api/v1/institution',
      '/api/admin-api/v1/exam',
      '/api/admin-api/v1/configuration-node',
    ];
    const results = {};
    for (const ep of endpoints) {
      const resp = await page.request.get(ep);
      results[ep] = resp.status();
      expect([401, 403]).toContain(resp.status());
    }
    console.log('[TC-AUD-11] Unauthenticated API statuses:', JSON.stringify(results));
  });

  test('TC-AUD-12: Exam Supervisor IDOR check on other user accounts by UUID', async ({ page }) => {
    const ts = Date.now();
    const supUser = `audit_idor_${ts}`;
    const supPass = 'Supervisor@123';

    await login(page, 'super-admin', 'admin');
    const adminToken = await getAccessToken(page);
    const meAdminResp = await page.request.get('/api/admin-api/v1/useraccount/me', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminMe = await meAdminResp.json();

    await page.goto('/user-account/create');
    await page.locator('.v-select', { hasText: 'Institution *' }).click();
    await page.waitForTimeout(300);
    await page.locator('.v-overlay .v-list-item').first().click();

    await page.getByLabel('Username *').fill(supUser);
    await page.getByLabel('Name *', { exact: true }).fill('Idor');
    await page.getByLabel('Last Name *').fill('Sup');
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

    const supToken = await getAccessToken(page);
    const getAdminById = await page.request.get(`/api/admin-api/v1/useraccount/${adminMe.uuid}`, {
      headers: { Authorization: `Bearer ${supToken}` },
    });
    console.log(`[TC-AUD-12] Supervisor GET /useraccount/${adminMe.uuid} -> ${getAdminById.status()}`);
    expect([401, 403]).toContain(getAdminById.status());
  });

  test('TC-AUD-13: CORS misconfiguration and Spring Boot Actuator/OpenAPI exposure check', async ({ page }) => {
    await login(page, 'super-admin', 'admin');
    const token = await getAccessToken(page);

    // Check CORS reflection on API
    const corsResp = await page.request.get('/api/admin-api/v1/useraccount/me', {
      headers: {
        Authorization: `Bearer ${token}`,
        Origin: 'https://untrusted.example.com',
      },
    });
    const acao = corsResp.headers()['access-control-allow-origin'] || null;
    const acac = corsResp.headers()['access-control-allow-credentials'] || null;

    // Check common Spring Boot Actuator / OpenAPI endpoints on :8080 and :80
    const probeUrls = [
      'http://localhost:8080/actuator',
      'http://localhost:8080/actuator/health',
      'http://localhost:8080/actuator/env',
      'http://localhost:8080/v3/api-docs',
      'http://localhost:8090/actuator/health',
    ];
    const probeResults = {};
    for (const url of probeUrls) {
      try {
        const r = await page.request.get(url);
        probeResults[url] = r.status();
      } catch (e) {
        probeResults[url] = 'ERR';
      }
    }
    console.log(`[TC-AUD-13] CORS ACAO=${acao} ACAC=${acac} | Endpoints=${JSON.stringify(probeResults)}`);
    expect(acao === '*' || acao === 'https://untrusted.example.com').toBe(false);
  });

  test('TC-AUD-14: Refresh token remains valid after UI logout', async ({ page }) => {
    await login(page, 'super-admin', 'admin');
    const refreshToken = await page.evaluate(() => {
      const raw = localStorage.getItem('auth___sebRefreshToken');
      if (!raw) return null;
      try { return JSON.parse(raw)?.refresh_token || raw; } catch { return raw; }
    });
    expect(refreshToken).toBeTruthy();

    await page.getByRole('button', { name: 'Profile' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login/);

    const refreshResp = await page.request.post('/api/oauth/token', {
      headers: {
        Authorization: 'Basic ' + Buffer.from('seb-server-gui:seb-server-gui').toString('base64'),
      },
      form: {
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      },
    });
    console.log(`[TC-AUD-14] POST /oauth/token (refresh_token) AFTER logout -> ${refreshResp.status()}`);
    expect([400, 401, 403]).toContain(refreshResp.status());
  });
});
